import dns from 'node:dns/promises';
import net from 'node:net';
import { Actor } from 'apify';

const MULTI_TLDS = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'com.au', 'net.au', 'org.au', 'co.nz',
  'com.br', 'com.ar', 'com.mx', 'co.jp', 'co.kr', 'co.in', 'com.sg', 'co.za', 'com.tr',
]);

const DEFAULT_DKIM_SELECTORS = ['google', 'selector1', 'selector2', 'default', 'k1', 's1', 's2', 'dkim', 'mail'];

const PROVIDER_RULES = [
  { name: 'Google Workspace', re: /(?:google\.com|googlemail\.com|smtp\.google\.com)$/i },
  { name: 'Microsoft 365', re: /(?:protection\.outlook\.com|mail\.eo\.outlook\.com)$/i },
  { name: 'Proofpoint', re: /pphosted\.com$/i },
  { name: 'Mimecast', re: /mimecast\.com$/i },
  { name: 'Zoho Mail', re: /zoho(?:mail)?\.(?:com|eu|in)$/i },
  { name: 'Proton Mail', re: /protonmail\.ch$/i },
  { name: 'Fastmail', re: /messagingengine\.com$/i },
  { name: 'Cloudflare Email Routing', re: /mx\.cloudflare\.net$/i },
  { name: 'Amazon SES', re: /inbound-smtp\.[a-z0-9-]+\.amazonaws\.com$/i },
  { name: 'Mailgun', re: /mailgun\.org$/i },
  { name: 'GoDaddy / Secureserver', re: /secureserver\.net$/i },
  { name: 'Namecheap / PrivateEmail', re: /privateemail\.com$/i },
];

function normalizeDomain(raw) {
  let s = String(raw || '').trim();
  if (!s) throw new Error('Empty domain');
  if (s.includes('@') && !/^https?:\/\//i.test(s)) {
    s = s.split('@').pop().trim();
  }
  if (/^https?:\/\//i.test(s)) {
    s = new URL(s).hostname;
  } else {
    s = s.split('/')[0].split(':')[0];
  }
  s = s.toLowerCase().replace(/\.+$/, '');
  if (!s || net.isIP(s) || s === 'localhost' || s.endsWith('.local') || s.endsWith('.internal')) {
    throw new Error(`Invalid or local domain: ${raw}`);
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)) {
    throw new Error(`Malformed domain: ${raw}`);
  }
  return s;
}

function getOrgDomain(host) {
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join('.');
  const keep = MULTI_TLDS.has(last2) && parts.length >= 3 ? 3 : 2;
  return parts.slice(-keep).join('.');
}

async function dnsWithTimeout(fn, timeoutMs = 4500) {
  let timer;
  try {
    return await Promise.race([
      fn(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('DNS timeout')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function resolveTxtSafe(host, timeoutMs) {
  try {
    const rows = await dnsWithTimeout(() => dns.resolveTxt(host), timeoutMs);
    return rows.map((chunks) => chunks.join(''));
  } catch {
    return [];
  }
}

async function resolveMxSafe(host, timeoutMs) {
  try {
    const rows = await dnsWithTimeout(() => dns.resolveMx(host), timeoutMs);
    return rows
      .map((r) => ({ exchange: String(r.exchange || '').toLowerCase().replace(/\.+$/, ''), priority: Number(r.priority) }))
      .sort((a, b) => a.priority - b.priority);
  } catch {
    return [];
  }
}

async function resolveCaaSafe(host, timeoutMs) {
  try {
    return await dnsWithTimeout(() => dns.resolveCaa(host), timeoutMs);
  } catch {
    return [];
  }
}

function detectMailProvider(mxRecords) {
  for (const r of mxRecords) {
    for (const rule of PROVIDER_RULES) {
      if (rule.re.test(r.exchange)) return rule.name;
    }
  }
  return mxRecords.length ? 'Custom / Self-Hosted' : 'None';
}

function analyzeSpf(txtRecords) {
  const spfRecords = txtRecords.filter((t) => /^v=spf1(?:\s|$)/i.test(t.trim()));
  if (!spfRecords.length) {
    return { present: false, multipleRecords: false, record: null, policy: 'none', directLookupCount: 0, exceedsLookupLimit: false };
  }
  const rec = spfRecords[0].trim();
  const tokens = rec.split(/\s+/).slice(1);
  let directLookups = 0;
  let policy = 'neutral';
  for (const tok of tokens) {
    const t = tok.toLowerCase();
    if (/^[+?~-]?include:/.test(t) || /^[+?~-]?a(?:[:/]|$)/.test(t) || /^[+?~-]?mx(?:[:/]|$)/.test(t) || /^[+?~-]?ptr(?:[:/]|$)/.test(t) || /^[+?~-]?exists:/.test(t) || /^redirect=/.test(t)) {
      directLookups++;
    }
    if (t === '-all') policy = 'hardfail (-all)';
    else if (t === '~all') policy = 'softfail (~all)';
    else if (t === '?all') policy = 'neutral (?all)';
    else if (t === '+all' || t === 'all') policy = 'allow-all (+all)';
  }
  return {
    present: true,
    multipleRecords: spfRecords.length > 1,
    record: rec,
    policy,
    directLookupCount: directLookups,
    exceedsLookupLimit: directLookups > 10,
  };
}

function analyzeDmarc(txtRecords) {
  const rec = txtRecords.find((t) => /^v=dmarc1\b/i.test(t.trim())) || null;
  if (!rec) return { present: false, record: null, policy: 'none', subdomainPolicy: null, pct: null, hasRua: false };
  const getTag = (k) => {
    const m = rec.match(new RegExp(`(?:^|;\\s*)${k}=([^;]+)`, 'i'));
    return m ? m[1].trim() : null;
  };
  return {
    present: true,
    record: rec.trim(),
    policy: (getTag('p') || 'none').toLowerCase(),
    subdomainPolicy: getTag('sp')?.toLowerCase() || null,
    pct: getTag('pct') ? Number(getTag('pct')) : 100,
    hasRua: Boolean(getTag('rua')),
  };
}

async function auditDomain(raw, dkimSelectors, timeoutMs) {
  const domain = normalizeDomain(raw);
  const orgDomain = getOrgDomain(domain);
  const candidates = domain === orgDomain ? [domain] : [domain, orgDomain];

  // Verify the requested host actually exists in DNS BEFORE falling back to orgDomain
  // (prevents NXDOMAIN subdomains like fake-999.shopify.com from returning ok:true and billing!)
  const [mxDirect, txtDirect, dmarcDirect, bimiDirect, caaDirect] = await Promise.all([
    resolveMxSafe(domain, timeoutMs),
    resolveTxtSafe(domain, timeoutMs),
    resolveTxtSafe(`_dmarc.${domain}`, timeoutMs),
    resolveTxtSafe(`default._bimi.${domain}`, timeoutMs),
    resolveCaaSafe(domain, timeoutMs),
  ]);

  if (!mxDirect.length && !txtDirect.length && !dmarcDirect.length) {
    const hasA = await dnsWithTimeout(() => dns.resolve4(domain), timeoutMs).then((r) => r.length > 0).catch(() => false);
    const hasAaaa = hasA ? true : await dnsWithTimeout(() => dns.resolve6(domain), timeoutMs).then((r) => r.length > 0).catch(() => false);
    const hasCname = (hasA || hasAaaa) ? true : await dnsWithTimeout(() => dns.resolveCname(domain), timeoutMs).then((r) => r.length > 0).catch(() => false);
    if (!hasA && !hasAaaa && !hasCname) {
      throw new Error(`Domain does not resolve (NXDOMAIN or no DNS records): ${domain}`);
    }
  }

  let mxRecords = mxDirect;
  let txtRecords = txtDirect;
  let dmarcTxt = dmarcDirect;
  let bimiTxt = bimiDirect;
  let caaRecords = caaDirect;
  let dmarcFromOrg = false;

  if (candidates.length > 1) {
    const [mxOrg, txtOrg, dmarcOrg, bimiOrg, caaOrg] = await Promise.all([
      mxRecords.length ? Promise.resolve([]) : resolveMxSafe(orgDomain, timeoutMs),
      txtRecords.some((t) => /^v=spf1\b/i.test(t.trim())) ? Promise.resolve([]) : resolveTxtSafe(orgDomain, timeoutMs),
      dmarcTxt.some((t) => /^v=dmarc1\b/i.test(t.trim())) ? Promise.resolve([]) : resolveTxtSafe(`_dmarc.${orgDomain}`, timeoutMs),
      bimiTxt.length ? Promise.resolve([]) : resolveTxtSafe(`default._bimi.${orgDomain}`, timeoutMs),
      caaRecords.length ? Promise.resolve([]) : resolveCaaSafe(orgDomain, timeoutMs),
    ]);
    if (!mxRecords.length) mxRecords = mxOrg;
    if (!txtRecords.some((t) => /^v=spf1\b/i.test(t.trim())) && txtOrg.length) txtRecords = txtOrg;
    if (!dmarcTxt.some((t) => /^v=dmarc1\b/i.test(t.trim())) && dmarcOrg.length) {
      dmarcTxt = dmarcOrg;
      dmarcFromOrg = true;
    }
    if (!bimiTxt.length) bimiTxt = bimiOrg;
    if (!caaRecords.length) caaRecords = caaOrg;
  }

  // Probe common DKIM selectors in parallel (RFC 6376: exclude revoked p=; keys)
  const dkimFound = [];
  if (dkimSelectors.length) {
    const probes = await Promise.all(
      dkimSelectors.slice(0, 12).map(async (sel) => {
        const cleanSel = String(sel || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        if (!cleanSel) return null;
        const recs = await resolveTxtSafe(`${cleanSel}._domainkey.${orgDomain}`, Math.min(timeoutMs, 3500));
        const valid = recs.find((r) => !/(?:^|;\s*)p=\s*(?:;|$)/i.test(r) && /(?:^|;\s*)p=[a-z0-9+/=]{16,}/i.test(r));
        return valid ? cleanSel : null;
      })
    );
    for (const s of probes) if (s) dkimFound.push(s);
  }

  const mailProvider = detectMailProvider(mxRecords);
  const spf = analyzeSpf(txtRecords);
  const dmarc = analyzeDmarc(dmarcTxt);
  // RFC 7489: when subdomain inherits orgDomain _dmarc, sp= overrides p= if set
  const effectiveDmarcPolicy = (dmarcFromOrg && dmarc.subdomainPolicy) ? dmarc.subdomainPolicy : dmarc.policy;
  dmarc.effectivePolicy = effectiveDmarcPolicy;
  const hasBimi = bimiTxt.some((t) => /^v=bimi1\b/i.test(t.trim()));
  const hasCaa = caaRecords.length > 0;

  // Score 0-100
  let score = 0;
  const gaps = [];
  if (mxRecords.length) score += 20;
  else gaps.push('No MX records found (cannot receive email)');

  if (spf.present) {
    score += 20;
    if (spf.multipleRecords) gaps.push('RFC 7208 violation: multiple v=spf1 TXT records found');
    else if (spf.exceedsLookupLimit) gaps.push(`SPF exceeds RFC 7208 10-lookup limit (${spf.directLookupCount} direct lookups)`);
    else if (spf.policy === 'hardfail (-all)' || spf.policy === 'softfail (~all)') score += 10;
    else gaps.push(`Weak SPF all-mechanism (${spf.policy}); use ~all or -all`);
  } else {
    gaps.push('Missing SPF (v=spf1) TXT record');
  }

  if (dmarc.present) {
    score += 15;
    if (effectiveDmarcPolicy === 'reject') score += 15;
    else if (effectiveDmarcPolicy === 'quarantine') score += 12;
    else {
      score += 4;
      gaps.push(`DMARC effective policy is ${effectiveDmarcPolicy} (monitoring only — upgrade to quarantine/reject)`);
    }
    if (dmarc.hasRua) score += 5;
    else gaps.push('DMARC missing rua= aggregate reporting address');
  } else {
    gaps.push('Missing _dmarc TXT record (vulnerable to domain spoofing)');
  }

  if (dkimFound.length) score += 10;
  else gaps.push('No standard DKIM selector found (verify custom selector)');

  if (hasBimi || hasCaa) score += 5;

  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

  return {
    input: raw,
    domain,
    orgDomain,
    ok: true,
    deliverabilityScore: score,
    grade,
    mailProvider,
    mxCount: mxRecords.length,
    mxRecords,
    spf,
    dmarc,
    dkimSelectorsFound: dkimFound,
    hasBimi,
    hasCaa,
    gaps,
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const domains = Array.isArray(input.domains) ? input.domains.filter((d) => typeof d === 'string' && d.trim()) : [];
const dkimSelectors = Array.isArray(input.dkimSelectors) && input.dkimSelectors.length ? input.dkimSelectors : DEFAULT_DKIM_SELECTORS;
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 10, 1), 25);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 5000, 2000), 15000);

if (!domains.length) {
  await Actor.fail('Input "domains" must be a non-empty array of domain names or website URLs.');
  process.exit(1);
}

const results = [];
let idx = 0;

async function worker() {
  while (idx < domains.length) {
    const cur = domains[idx++];
    let row;
    try {
      row = await auditDomain(cur, dkimSelectors, timeoutMs);
    } catch (err) {
      const msg = String(err?.message || err);
      row = {
        input: cur,
        domain: null,
        orgDomain: null,
        ok: false,
        deliverabilityScore: 0,
        grade: 'F',
        mailProvider: 'Unknown',
        mxCount: 0,
        gaps: [msg],
        error: msg,
      };
    }
    results.push(row);
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'domain-deliverability-checked', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, domains.length) }, () => worker()));
const okRows = results.filter((r) => r.ok);
await Actor.setValue('OUTPUT', {
  total: results.length,
  succeeded: okRows.length,
  avgScore: okRows.length ? Math.round(okRows.reduce((a, b) => a + b.deliverabilityScore, 0) / okRows.length) : 0,
});
await Actor.exit();
