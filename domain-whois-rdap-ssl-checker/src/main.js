import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import { Actor } from 'apify';
import { isPrivateIp, safeFetch } from './safe_net.js';

function normalizeDomain(raw) {
  let s = String(raw || '').trim();
  if (!s) throw new Error('Empty domain');
  // Parse via URL so bare IDN domains convert to punycode ASCII automatically
  let host;
  try {
    host = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname;
  } catch {
    throw new Error(`Malformed domain: ${raw}`);
  }
  host = host.toLowerCase().replace(/\.+$/, '');
  if (!host || net.isIP(host) || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error(`Invalid or local domain: ${raw}`);
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(host)) {
    throw new Error(`Malformed domain: ${raw}`);
  }
  return host;
}

async function probeTlsCert(domain, timeoutMs = 6000) {
  let addrs;
  try {
    addrs = await dns.lookup(domain, { all: true });
  } catch {
    return { ok: false, error: 'DNS resolution failed' };
  }
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    return { ok: false, error: 'Private IP blocked' };
  }
  const preferred = addrs.find((a) => a.family === 4) || addrs[0];

  return await new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { sock.destroy(); } catch {}
      resolve(val);
    };
    const sock = tls.connect({
      host: preferred.address,
      port: 443,
      servername: domain,
      rejectUnauthorized: false,
    }, () => {
      const cert = sock.getPeerCertificate();
      if (!cert || !cert.valid_to) {
        finish({ ok: false, error: 'No peer certificate returned' });
        return;
      }
      const fromMs = cert.valid_from ? Date.parse(cert.valid_from) : NaN;
      const toMs = cert.valid_to ? Date.parse(cert.valid_to) : NaN;
      const validFrom = Number.isFinite(fromMs) ? new Date(fromMs).toISOString() : null;
      const validTo = Number.isFinite(toMs) ? new Date(toMs).toISOString() : null;
      const daysRemaining = Number.isFinite(toMs) ? Math.floor((toMs - Date.now()) / 86400000) : null;
      const sans = typeof cert.subjectaltname === 'string'
        ? cert.subjectaltname.split(',').map((x) => x.trim().replace(/^DNS:/i, '')).slice(0, 20)
        : [];
      finish({
        ok: true,
        authorized: sock.authorized,
        authError: sock.authorized ? null : (sock.authorizationError || null),
        protocol: sock.getProtocol() || null,
        subjectCN: cert.subject?.CN || null,
        issuer: cert.issuer?.O || cert.issuer?.CN || null,
        validFrom,
        validTo,
        daysRemaining,
        sanCount: sans.length,
        sans,
      });
    });
    const timer = setTimeout(() => finish({ ok: false, error: 'TLS handshake timeout' }), timeoutMs);
    sock.on('error', (err) => finish({ ok: false, error: String(err?.message || err) }));
  });
}

function parseRdap(doc) {
  const events = Array.isArray(doc.events) ? doc.events : [];
  const getEvt = (action) => events.find((e) => String(e.eventAction || '').toLowerCase() === action)?.eventDate || null;
  const createdAt = getEvt('registration');
  const expiresAt = getEvt('expiration');
  const updatedAt = getEvt('last changed');
  const createdMs = createdAt ? Date.parse(createdAt) : NaN;
  const expiresMs = expiresAt ? Date.parse(expiresAt) : NaN;
  const domainAgeDays = Number.isFinite(createdMs) ? Math.floor((Date.now() - createdMs) / 86400000) : null;
  const daysUntilDomainExpiry = Number.isFinite(expiresMs) ? Math.floor((expiresMs - Date.now()) / 86400000) : null;

  let registrar = null;
  for (const ent of Array.isArray(doc.entities) ? doc.entities : []) {
    const roles = (ent.roles || []).map((r) => String(r).toLowerCase());
    if (roles.includes('registrar')) {
      const vcard = Array.isArray(ent.vcardArray?.[1]) ? ent.vcardArray[1] : [];
      const fn = vcard.find((row) => row[0] === 'fn');
      registrar = fn?.[3] || ent.handle || null;
      break;
    }
  }
  const nameservers = (Array.isArray(doc.nameservers) ? doc.nameservers : [])
    .map((ns) => String(ns.ldhName || '').toLowerCase().replace(/\.+$/, ''))
    .filter(Boolean);
  const statuses = Array.isArray(doc.status) ? doc.status : [];

  return {
    rdapFound: true,
    registrar,
    createdAt,
    updatedAt,
    expiresAt,
    domainAgeDays,
    daysUntilDomainExpiry,
    nameservers,
    statuses,
  };
}

async function auditDomain(raw, checkSsl, timeoutMs) {
  const domain = normalizeDomain(raw);
  const [rdapRes, sslInfo] = await Promise.all([
    safeFetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { timeoutMs, maxBytes: 500_000 }).catch(() => null),
    checkSsl ? probeTlsCert(domain, Math.min(timeoutMs, 7000)) : Promise.resolve(null),
  ]);

  let rdap = { rdapFound: false, registrar: null, createdAt: null, updatedAt: null, expiresAt: null, domainAgeDays: null, daysUntilDomainExpiry: null, nameservers: [], statuses: [] };
  if (rdapRes && rdapRes.resp?.status === 200) {
    try {
      rdap = parseRdap(JSON.parse(rdapRes.text || '{}'));
    } catch {
      // ignore non-JSON RDAP response
    }
  }

  if (!rdap.rdapFound && !(sslInfo && sslInfo.ok)) {
    throw new Error(`Neither RDAP nor TLS certificate could be retrieved for ${domain}`);
  }

  return {
    domain,
    ok: true,
    ...rdap,
    sslValid: sslInfo ? Boolean(sslInfo.ok && sslInfo.authorized) : null,
    sslDaysRemaining: sslInfo?.daysRemaining ?? null,
    sslIssuer: sslInfo?.issuer ?? null,
    sslProtocol: sslInfo?.protocol ?? null,
    sslValidTo: sslInfo?.validTo ?? null,
    ssl: sslInfo,
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const domains = Array.isArray(input.domains) ? input.domains.filter((d) => typeof d === 'string' && d.trim()) : [];
const checkSsl = input.checkSsl !== false;
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 6, 1), 15);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 10000, 3000), 25000);

if (!domains.length) {
  await Actor.fail('Input "domains" must be a non-empty array of domain names.');
  process.exit(1);
}

let total = 0;
let succeeded = 0;
let idx = 0;

async function worker() {
  while (idx < domains.length) {
    const cur = domains[idx++];
    let row;
    try {
      row = await auditDomain(cur, checkSsl, timeoutMs);
    } catch (err) {
      row = {
        domain: cur,
        ok: false,
        rdapFound: false,
        registrar: null,
        expiresAt: null,
        sslValid: false,
        sslDaysRemaining: null,
        error: String(err?.message || err),
      };
    }
    total++;
    if (row.ok) succeeded++;
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'domain-rdap-ssl-checked', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, domains.length) }, () => worker()));
await Actor.setValue('OUTPUT', { total, succeeded });
await Actor.exit();
