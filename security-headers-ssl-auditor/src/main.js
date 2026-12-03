import dns from 'node:dns/promises';
import { Actor } from 'apify';
import { safeFetch, normalizePublicUrl, runPool } from './safe_net.js';

const USER_AGENT = 'Mozilla/5.0 (compatible; LumaStudioSecurityAuditor/1.0; +https://matiascorrea2024-star.github.io/lumastudio-seo-tools/)';
const MULTI_LABEL_TLDS = new Set(['co.uk', 'org.uk', 'com.au', 'net.au', 'co.nz', 'com.br', 'com.ar', 'co.jp', 'com.mx', 'co.za']);

async function safeCharge(eventName, count = 1) {
  try {
    if (typeof Actor.charge === 'function') await Actor.charge({ eventName, count });
  } catch (_e) {}
}

async function resolveTxtSafe(domain) {
  let timer;
  try {
    const records = await Promise.race([
      dns.resolveTxt(domain),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('DNS timeout')), 5000); }),
    ]);
    return records.map((chunks) => chunks.join(''));
  } catch (_e) {
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getCandidateDomains(hostname) {
  const clean = hostname.toLowerCase().replace(/^www\./, '');
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return [clean];
  const lastTwo = parts.slice(-2).join('.');
  const minLabels = MULTI_LABEL_TLDS.has(lastTwo) ? 3 : 2;
  const out = [];
  for (let i = 0; i <= parts.length - minLabels; i++) {
    out.push(parts.slice(i).join('.'));
  }
  return out;
}

export async function auditSecurityUrl(rawUrl, checkEmailDns = true) {
  const url = normalizePublicUrl(rawUrl);
  if (!url) return { url: rawUrl, ok: false, error: 'Invalid or blocked URL' };
  try {
    const { resp, finalUrl } = await safeFetch(url, { method: 'GET', timeoutMs: 12000, maxBytes: 32 * 1024, userAgent: USER_AGENT });
    const h = (k) => resp.headers.get(k) || null;
    const isHttps = finalUrl.startsWith('https://');

    const headers = {
      strictTransportSecurity: h('strict-transport-security'),
      contentSecurityPolicy: h('content-security-policy'),
      xFrameOptions: h('x-frame-options'),
      xContentTypeOptions: h('x-content-type-options'),
      referrerPolicy: h('referrer-policy'),
      permissionsPolicy: h('permissions-policy'),
      crossOriginOpenerPolicy: h('cross-origin-opener-policy'),
      server: h('server'),
      xPoweredBy: h('x-powered-by'),
    };

    let score = 100;
    const missingHeaders = [];
    const findings = [];

    if (!isHttps) { score -= 25; findings.push('Final URL is not served over HTTPS'); }
    if (!headers.strictTransportSecurity) { score -= 15; missingHeaders.push('Strict-Transport-Security'); }
    if (!headers.contentSecurityPolicy) { score -= 20; missingHeaders.push('Content-Security-Policy'); }
    if (!headers.xFrameOptions && !(headers.contentSecurityPolicy && /frame-ancestors/i.test(headers.contentSecurityPolicy))) {
      score -= 10; missingHeaders.push('X-Frame-Options / CSP frame-ancestors');
    }
    const xctoTokens = (headers.xContentTypeOptions || '').split(',').map((v) => v.trim().toLowerCase());
    if (!xctoTokens.includes('nosniff')) {
      score -= 10; missingHeaders.push('X-Content-Type-Options: nosniff');
    }
    if (!headers.referrerPolicy) { score -= 8; missingHeaders.push('Referrer-Policy'); }
    if (!headers.permissionsPolicy) { score -= 7; missingHeaders.push('Permissions-Policy'); }
    if (headers.xPoweredBy) { score -= 3; findings.push(`Exposes X-Powered-By header (${headers.xPoweredBy})`); }

    let hasSpf = null;
    let spfRecord = null;
    let hasDmarc = null;
    let dmarcRecord = null;
    let dmarcPolicy = null;
    let dnsDomainChecked = null;

    if (checkEmailDns) {
      const candidates = getCandidateDomains(new URL(finalUrl).hostname);
      dnsDomainChecked = candidates[0];
      for (const dom of candidates) {
        if (!spfRecord) {
          const rootTxt = await resolveTxtSafe(dom);
          const foundSpf = rootTxt.find((r) => /^v=spf1\b/i.test(r.trim()));
          if (foundSpf) { spfRecord = foundSpf; dnsDomainChecked = dom; }
        }
        if (!dmarcRecord) {
          const dmarcTxt = await resolveTxtSafe('_dmarc.' + dom);
          const foundDmarc = dmarcTxt.find((r) => /^v=DMARC1\b/i.test(r.trim()));
          if (foundDmarc) { dmarcRecord = foundDmarc; dnsDomainChecked = dom; }
        }
        if (spfRecord && dmarcRecord) break;
      }
      hasSpf = Boolean(spfRecord);
      hasDmarc = Boolean(dmarcRecord);
      if (dmarcRecord) {
        const pm = dmarcRecord.match(/\bp=(none|quarantine|reject)\b/i);
        dmarcPolicy = pm ? pm[1].toLowerCase() : null;
      }
      if (!hasSpf) { score -= 6; findings.push(`No SPF TXT record found on ${candidates[candidates.length - 1]}`); }
      if (!hasDmarc) { score -= 6; findings.push(`No DMARC TXT record found on _dmarc.${candidates[candidates.length - 1]}`); }
      else if (dmarcPolicy === 'none') { score -= 2; findings.push('DMARC policy is p=none (monitoring only, does not quarantine/reject spoofing)'); }
    }

    score = Math.max(0, score);
    const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 65 ? 'C' : score >= 50 ? 'D' : 'F';

    return {
      url, finalUrl, httpStatus: resp.status, ok: resp.ok, isHttps,
      securityScore: score, grade,
      missingHeaders, findings,
      dnsDomainChecked, hasSpf, spfRecord, hasDmarc, dmarcPolicy, dmarcRecord,
      headers,
    };
  } catch (err) {
    return { url, ok: false, error: err?.message || String(err) };
  }
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const urls = Array.isArray(input.urls) ? input.urls : [];
const checkEmailDns = input.checkEmailDns !== false;
const maxConcurrency = Math.min(10, Math.max(1, Number(input.maxConcurrency) || 5));

const results = await runPool(urls, maxConcurrency, async (u) => {
  const row = await auditSecurityUrl(u, checkEmailDns);
  await Actor.pushData(row);
  if (row.ok) await safeCharge('domain-audited', 1);
  return row;
});

console.log(`Audited ${results.length} domain(s) for security posture.`);
await Actor.exit();
