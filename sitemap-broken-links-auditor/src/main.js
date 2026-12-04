import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch, normalizePublicUrl, runPool } from './safe_net.js';

const USER_AGENT = 'Mozilla/5.0 (compatible; LumaStudioSitemapAuditor/1.0; +https://matiascorrea2024-star.github.io/lumastudio-seo-tools/)';

async function safeCharge(eventName, count = 1) {
  try {
    if (typeof Actor.charge === 'function') await Actor.charge({ eventName, count });
  } catch (_e) {}
}

function localTagName(el) {
  const raw = String(el?.name || '').toLowerCase();
  const idx = raw.indexOf(':');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

async function collectSitemapUrls(sitemapUrl, maxUrls, seen = new Set(), childErrors = [], depth = 0) {
  if (depth > 2) return [];
  const norm = normalizePublicUrl(sitemapUrl);
  if (!norm) throw new Error('Invalid or blocked sitemapUrl');
  const { resp, text: xml } = await safeFetch(norm, { timeoutMs: 12000, userAgent: USER_AGENT });
  if (!resp.ok) throw new Error(`Sitemap fetch failed with HTTP ${resp.status}`);

  const $ = cheerio.load(xml, { xmlMode: true });
  const nestedSitemaps = [];
  const pageLocs = [];

  // Namespace-agnostic traversal handles both <url><loc> and <sm:url><sm:loc>
  $('*').each((_, el) => {
    const tag = localTagName(el);
    if (tag !== 'loc') return;
    const parentTag = localTagName(el.parent);
    const locText = $(el).text().trim();
    if (!locText) return;
    if (parentTag === 'sitemap') nestedSitemaps.push(locText);
    else if (parentTag === 'url') pageLocs.push(locText);
  });

  const urls = [];
  if (nestedSitemaps.length > 0) {
    for (const child of nestedSitemaps.slice(0, 30)) {
      if (seen.size >= maxUrls) break;
      try {
        const sub = await collectSitemapUrls(child, maxUrls, seen, childErrors, depth + 1);
        for (const u of sub) urls.push(u);
      } catch (err) {
        childErrors.push({ sitemap: child, error: err?.message || String(err) });
      }
    }
    return urls;
  }

  for (const loc of pageLocs) {
    if (seen.size >= maxUrls) break;
    const valid = normalizePublicUrl(loc);
    if (valid && !seen.has(valid)) {
      seen.add(valid);
      urls.push(valid);
    }
  }
  return urls;
}

export async function checkSingleUrl(targetUrl) {
  const t0 = Date.now();
  try {
    let r = await safeFetch(targetUrl, { method: 'HEAD', timeoutMs: 10000, userAgent: USER_AGENT });
    if (r.resp.status === 405 || r.resp.status === 403 || r.resp.status === 501) {
      r = await safeFetch(targetUrl, { method: 'GET', timeoutMs: 10000, maxBytes: 16 * 1024, userAgent: USER_AGENT });
    }
    const ttfbMs = Date.now() - t0;
    const status = r.resp.status;
    const redirected = r.finalUrl.split('#')[0] !== targetUrl.split('#')[0];
    const health = status >= 200 && status < 300
      ? (redirected ? 'REDIRECT_TO_200' : 'OK')
      : (status >= 400 ? 'BROKEN' : 'WARN');

    return {
      url: targetUrl,
      finalUrl: r.finalUrl,
      httpStatus: status,
      ok: true,
      health,
      redirected,
      ttfbMs,
    };
  } catch (err) {
    return {
      url: targetUrl,
      ok: false,
      health: 'ERROR',
      error: err?.message || String(err),
      ttfbMs: Date.now() - t0,
    };
  }
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const sitemapUrl = String(input.sitemapUrl || '').trim();
const maxUrls = Math.min(500, Math.max(1, Number(input.maxUrls) || 100));
const maxConcurrency = Math.min(10, Math.max(1, Number(input.maxConcurrency) || 5));

const childErrors = [];
let urls = [];
try {
  urls = await collectSitemapUrls(sitemapUrl, maxUrls, new Set(), childErrors, 0);
} catch (err) {
  const msg = err?.message || String(err);
  await Actor.pushData({ url: sitemapUrl, ok: false, health: 'ERROR', error: msg });
  await Actor.fail(`Failed to load sitemap: ${msg}`);
  process.exit(0);
}

console.log(`Discovered ${urls.length} unique URL(s) in ${sitemapUrl} (child sitemap errors: ${childErrors.length})`);
if (childErrors.length > 0) {
  for (const ce of childErrors) {
    await Actor.pushData({ url: ce.sitemap, ok: false, health: 'CHILD_SITEMAP_ERROR', error: ce.error });
  }
}

const results = await runPool(urls, maxConcurrency, async (u) => {
  const row = await checkSingleUrl(u);
  row.next_steps_fix = buildNextStepsFix('sitemap-broken-links-auditor', (row.ok ? 0 : 1));
    await Actor.pushData(row);
  if (row.ok) await safeCharge('url-checked', 1);
  return row;
});

console.log(`Checked ${results.length} unique sitemap URL(s).`);
await Actor.exit();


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
