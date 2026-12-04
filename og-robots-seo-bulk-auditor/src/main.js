import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch, normalizePublicUrl, runPool } from './safe_net.js';

const USER_AGENT = 'Mozilla/5.0 (compatible; LumaStudioSEOAuditor/1.0; +https://matiascorrea2024-star.github.io/lumastudio-seo-tools/)';
const MAX_ORIGIN_CACHE = 500;

async function safeCharge(eventName, count = 1) {
  try {
    if (typeof Actor.charge === 'function') await Actor.charge({ eventName, count });
  } catch (_e) {}
}

export function parseRobotsTxt(txt) {
  let disallowAll = false;
  const sitemaps = [];
  if (!txt) return { disallowAll, sitemaps };
  let groupHasStar = false;
  let seenRule = false;
  let groupDisallowRoot = false;
  let groupAllowRoot = false;

  const flushGroup = () => {
    if (groupHasStar && groupDisallowRoot && !groupAllowRoot) disallowAll = true;
    groupHasStar = false; seenRule = false; groupDisallowRoot = false; groupAllowRoot = false;
  };

  for (const raw of txt.split(/\r?\n/)) {
    if (!raw.trim()) { flushGroup(); continue; }
    const line = raw.split('#')[0].trim();
    if (!line) continue;
    const ua = line.match(/^user-agent\s*:\s*(.+)$/i);
    if (ua) {
      if (seenRule) flushGroup();
      if (ua[1].trim() === '*') groupHasStar = true;
      continue;
    }
    const sm = line.match(/^sitemap\s*:\s*(.+)$/i);
    if (sm) {
      const v = sm[1].trim();
      if (v && sitemaps.length < 15 && !sitemaps.includes(v)) sitemaps.push(v);
      continue;
    }
    const dir = line.match(/^(disallow|allow)\s*:\s*(.*)$/i);
    if (dir) {
      seenRule = true;
      if (groupHasStar && dir[2].trim() === '/') {
        if (dir[1].toLowerCase() === 'disallow') groupDisallowRoot = true;
        if (dir[1].toLowerCase() === 'allow') groupAllowRoot = true;
      }
    }
  }
  flushGroup();
  return { disallowAll, sitemaps };
}

// Promise-based bounded origin cache deduplicates concurrent /robots.txt & /sitemap.xml probes
const originCache = new Map();

function checkOriginFiles(origin) {
  if (originCache.has(origin)) return originCache.get(origin);
  if (originCache.size >= MAX_ORIGIN_CACHE) {
    const oldest = originCache.keys().next().value;
    originCache.delete(oldest);
  }
  const promise = (async () => {
    const res = { robotsStatus: null, robotsDisallowAll: false, sitemapsInRobots: [], sitemapXmlStatus: null };
    try {
      const r1 = await safeFetch(origin + '/robots.txt', { timeoutMs: 6000, maxBytes: 256 * 1024, userAgent: USER_AGENT });
      res.robotsStatus = r1.resp.status;
      if (r1.resp.ok) {
        const p = parseRobotsTxt(r1.text);
        res.robotsDisallowAll = p.disallowAll;
        res.sitemapsInRobots = p.sitemaps;
      }
    } catch (_e) {}
    try {
      const r2 = await safeFetch(origin + '/sitemap.xml', { method: 'HEAD', timeoutMs: 6000, userAgent: USER_AGENT });
      res.sitemapXmlStatus = r2.resp.status;
    } catch (_e) {}
    return res;
  })();
  originCache.set(origin, promise);
  return promise;
}

export async function auditSeoUrl(rawUrl, checkRobots = true) {
  const url = normalizePublicUrl(rawUrl);
  if (!url) return { url: rawUrl, ok: false, error: 'Invalid or blocked URL' };
  try {
    const { resp, finalUrl, text: html } = await safeFetch(url, { timeoutMs: 12000, userAgent: USER_AGENT });
    const $ = cheerio.load(html);

    const title = ($('title').first().text() || '').trim();
    const description = ($('meta[name="description" i]').attr('content') || '').trim();
    const robotsMeta = ($('meta[name="robots" i]').attr('content') || '').trim();
    const xRobotsTag = resp.headers.get('x-robots-tag') || '';

    const canonEls = $('link[rel="canonical" i]').toArray();
    const canonRaw = canonEls[0] ? ($(canonEls[0]).attr('href') || '').trim() : '';
    const canonResolved = normalizePublicUrl(canonRaw, finalUrl);
    let canonicalStatus = 'missing';
    if (canonEls.length > 1) canonicalStatus = 'duplicate';
    else if (canonRaw) canonicalStatus = !canonResolved ? 'invalid' : (canonResolved.split('#')[0] === finalUrl.split('#')[0] ? 'self' : 'mismatch');

    const h1s = $('h1').toArray().map((e) => $(e).text().trim()).filter(Boolean);
    const ogTitle = ($('meta[property="og:title" i], meta[name="og:title" i]').attr('content') || '').trim();
    const ogDesc = ($('meta[property="og:description" i], meta[name="og:description" i]').attr('content') || '').trim();
    const ogImg = normalizePublicUrl(($('meta[property="og:image" i], meta[name="og:image" i]').attr('content') || '').trim(), finalUrl);
    const twitterCard = ($('meta[name="twitter:card" i], meta[property="twitter:card" i]').attr('content') || '').trim();

    const schemaTypes = [];
    let jsonLdErrors = 0;
    $('script[type]').each((_, el) => {
      if (($(el).attr('type') || '').toLowerCase().split(';')[0].trim() !== 'application/ld+json') return;
      const raw = ($(el).html() || '').trim();
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        const walk = (n) => {
          if (!n || typeof n !== 'object') return;
          if (Array.isArray(n)) { n.forEach(walk); return; }
          if (n['@type']) (Array.isArray(n['@type']) ? n['@type'] : [n['@type']]).forEach((x) => { if (typeof x === 'string' && !schemaTypes.includes(x)) schemaTypes.push(x); });
          if (n['@graph']) walk(n['@graph']);
        };
        walk(parsed);
      } catch (_e) { jsonLdErrors += 1; }
    });

    const originInfo = checkRobots ? await checkOriginFiles(new URL(finalUrl).origin) : null;
    const noindex = /noindex/i.test(robotsMeta) || /noindex/i.test(xRobotsTag);

    let score = 100;
    const issues = [];
    if (!title) { score -= 20; issues.push('Missing <title>'); }
    else if (title.length < 25 || title.length > 65) { score -= 6; issues.push(`Title length ${title.length} chars (target 30-60)`); }
    if (!description) { score -= 15; issues.push('Missing meta description'); }
    else if (description.length < 80 || description.length > 165) { score -= 5; issues.push(`Meta description ${description.length} chars (target 120-160)`); }
    if (canonicalStatus === 'missing' || canonicalStatus === 'duplicate' || canonicalStatus === 'invalid') { score -= 10; issues.push(`Canonical issue: ${canonicalStatus}`); }
    else if (canonicalStatus === 'mismatch') { score -= 4; issues.push('Canonical points to a different URL'); }
    if (h1s.length === 0) { score -= 10; issues.push('No <h1> found'); }
    else if (h1s.length > 1) { score -= 4; issues.push(`${h1s.length} <h1> tags found`); }
    if (noindex) { score -= 25; issues.push('Page blocked by noindex directive'); }
    if (originInfo?.robotsDisallowAll) { score -= 25; issues.push('robots.txt has Disallow: / for User-agent: *'); }
    if (!ogTitle || !ogDesc || !ogImg) { score -= 10; issues.push('Incomplete Open Graph tags'); }
    if (!twitterCard) { score -= 4; issues.push('Missing twitter:card'); }
    if (jsonLdErrors > 0) { score -= 8; issues.push(`${jsonLdErrors} invalid JSON-LD block(s)`); }

    return {
      url, finalUrl, httpStatus: resp.status, ok: resp.ok,
      seoScore: Math.max(0, score), issues,
      title, titleLength: title.length,
      description, descriptionLength: description.length,
      canonical: canonResolved || canonRaw || null, canonicalStatus,
      h1Count: h1s.length, h1First: h1s[0] || null,
      noindex, robotsMeta: robotsMeta || null, xRobotsTag: xRobotsTag || null,
      openGraph: { title: ogTitle || null, description: ogDesc || null, image: ogImg, twitterCard: twitterCard || null },
      schemaTypes, jsonLdErrors,
      originRobotsAndSitemap: originInfo,
    };
  } catch (err) {
    return { url, ok: false, error: err?.message || String(err) };
  }
}

if (process.env.LOCAL_TEST_URL) {
  console.log(JSON.stringify(await auditSeoUrl(process.env.LOCAL_TEST_URL, true), null, 2));
} else {
  await Actor.init();
  const input = (await Actor.getInput()) || {};
  const urls = Array.isArray(input.urls) ? input.urls : [];
  const checkRobots = input.checkRobotsAndSitemap !== false;
  const maxConcurrency = Math.min(10, Math.max(1, Number(input.maxConcurrency) || 5));

  const results = await runPool(urls, maxConcurrency, async (u) => {
    const row = await auditSeoUrl(u, checkRobots);
    row.next_steps_fix = buildNextStepsFix('og-robots-seo-bulk-auditor', (row.issues ? row.issues.length : 0));
    await Actor.pushData(row);
    if (row.ok) await safeCharge('page-audited', 1);
    return row;
  });

  console.log(`Audited ${results.length} SEO URL(s).`);
  await Actor.exit();
}


function buildNextStepsFix(actorSlug, detectedIssuesCount = 0) {
  const scopesByActor = {
    'shopify-gmc-eaa-auditor':
      'Turnkey Shopify Liquid remediation for EU EAA / WCAG 2.2 AA accessibility, cart keyboard traps, and Google Merchant Center (GMC) JSON-LD schema mismatches.',
    'og-robots-seo-bulk-auditor':
      'Technical SEO & AI Search (GEO) patch: structured metadata repair, OpenGraph/JSON-LD synchronization, and robots.txt / crawler directive optimization.',
    'gdpr-cookie-tracker-auditor':
      'Pre-consent script blocking, third-party tracker containment, and Google Consent Mode v2 implementation.',
    'sitemap-broken-links-auditor':
      'Automated redirect mapping (301), Liquid/CMS broken internal link patching, and XML sitemap regeneration.',
    'website-contact-social-extractor':
      'Custom B2B lead-to-audit automation: connect extracted domains directly to automated WCAG, GMC, and SEO diagnostic pipelines via n8n or API.',
  };
  const actionRequired =
    actorSlug === 'website-contact-social-extractor'
      ? 'pipeline_integration_available'
      : detectedIssuesCount > 0
      ? 'remediation_recommended'
      : 'monitoring_recommended';
  return {
    status: actionRequired,
    detected_issues: detectedIssuesCount,
    engineering_scope:
      scopesByActor[actorSlug] ||
      'Full-stack WCAG 2.2 AA, Technical SEO/GEO, and Shopify Liquid code remediation.',
    turnkey_priority_sprint: {
      sla: '24_to_48_hours',
      white_label_agency_ready: true,
      payment_rails: 'USD ACH / Corporate Card (Payoneer Invoice)',
      brief_and_booking_url:
        'https://matiascorrea2024-star.github.io/lumastudio-seo-tools/shopify-shield.html',
    },
    marketplace_escrow_option: {
      platform: 'Fiverr',
      tiers_usd: [45, 125, 295],
      checkout_url:
        'https://www.fiverr.com/matiascorreaxls/fix-shopify-wcag-and-eu-eaa-accessibility-bugs',
    },
  };
}
