import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch, normalizePublicUrl, runPool } from './safe_net.js';

const USER_AGENT = 'Mozilla/5.0 (compatible; LumaStudioStoreAuditor/1.0; +https://matiascorrea2024-star.github.io/lumastudio-seo-tools/)';
const isNonEmptyObj = (v) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0;

function isViewportZoomLocked(viewport) {
  const vp = String(viewport || '');
  if (/(?:^|[,;\s])user-scalable\s*=\s*(no|0)\b/i.test(vp)) return true;
  const m = vp.match(/(?:^|[,;\s])maximum-scale\s*=\s*([0-9]*\.?[0-9]+)/i);
  if (m) {
    const val = parseFloat(m[1]);
    if (Number.isFinite(val) && val <= 1) return true;
  }
  return false;
}

async function safeCharge(eventName, count = 1) {
  try {
    if (typeof Actor.charge === 'function') await Actor.charge({ eventName, count });
  } catch (_e) {}
}

export async function auditStoreUrl(rawUrl, timeoutMs = 12000) {
  const url = normalizePublicUrl(rawUrl);
  if (!url) return { url: rawUrl, ok: false, error: 'Invalid or blocked URL' };
  const t0 = Date.now();
  try {
    const { resp, finalUrl, text: html } = await safeFetch(url, { timeoutMs, userAgent: USER_AGENT });
    const ttfbMs = Date.now() - t0;
    const $ = cheerio.load(html);

    const isShopify = /cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(html);

    const schemaTypes = new Set();
    let hasProduct = false;
    let hasOfferPrice = false;
    let hasReturnPolicy = false;
    let hasShippingDetails = false;
    let hasGtinOrSku = false;
    let invalidJsonLdCount = 0;

    $('script[type]').each((_, el) => {
      if (($(el).attr('type') || '').toLowerCase().split(';')[0].trim() !== 'application/ld+json') return;
      const txt = ($(el).html() || '').trim();
      if (!txt) return;
      try {
        const parsed = JSON.parse(txt);
        const walk = (node) => {
          if (!node || typeof node !== 'object') return;
          if (Array.isArray(node)) { node.forEach(walk); return; }
          if (node['@type']) {
            const arr = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
            arr.forEach((x) => {
              if (typeof x === 'string') {
                schemaTypes.add(x);
                if (x === 'Product' || x === 'ProductGroup') hasProduct = true;
                if (x === 'MerchantReturnPolicy') hasReturnPolicy = true;
                if (x === 'OfferShippingDetails') hasShippingDetails = true;
              }
            });
          }
          if (isNonEmptyObj(node.hasMerchantReturnPolicy) || (Array.isArray(node.hasMerchantReturnPolicy) && node.hasMerchantReturnPolicy.some(isNonEmptyObj))) hasReturnPolicy = true;
          if (isNonEmptyObj(node.shippingDetails) || (Array.isArray(node.shippingDetails) && node.shippingDetails.some(isNonEmptyObj))) hasShippingDetails = true;
          if (node.sku || node.gtin || node.gtin13 || node.gtin12 || node.mpn) hasGtinOrSku = true;
          if (node.offers) {
            const offs = Array.isArray(node.offers) ? node.offers : [node.offers];
            offs.forEach((o) => {
              if (o && (o.price !== undefined || o.lowPrice !== undefined)) hasOfferPrice = true;
              if (o && (isNonEmptyObj(o.hasMerchantReturnPolicy) || (Array.isArray(o.hasMerchantReturnPolicy) && o.hasMerchantReturnPolicy.some(isNonEmptyObj)))) hasReturnPolicy = true;
              if (o && (isNonEmptyObj(o.shippingDetails) || (Array.isArray(o.shippingDetails) && o.shippingDetails.some(isNonEmptyObj)))) hasShippingDetails = true;
            });
          }
          Object.values(node).forEach((v) => { if (v && typeof v === 'object') walk(v); });
        };
        walk(parsed);
      } catch (_e) {
        invalidJsonLdCount += 1;
      }
    });

    const htmlLang = ($('html').attr('lang') || '').trim();
    const viewport = ($('meta[name="viewport" i]').attr('content') || '').trim();
    const zoomLocked = isViewportZoomLocked(viewport);
    const totalImgs = $('img').length;
    let missingAltImgs = 0;
    $('img').each((_, el) => { if ($(el).attr('alt') === undefined) missingAltImgs += 1; });
    let unnamedButtons = 0;
    $('button').each((_, el) => {
      const txt = $(el).text().trim();
      const aria = ($(el).attr('aria-label') || $(el).attr('aria-labelledby') || $(el).attr('title') || '').trim();
      if (!txt && !aria) unnamedButtons += 1;
    });
    const hasAccessibilityStatementLink = $('a').toArray().some((el) => /accessibility/i.test($(el).text() + ' ' + ($(el).attr('href') || '')));
    // Script-only check avoids false positives from blog/article copy mentioning overlays
    const scriptSrcs = $('script[src]').toArray().map((el) => $(el).attr('src') || '').join('\n');
    const hasOverlayWidget = /accessibe|userway|audioeye|equalweb|acsbapp/i.test(scriptSrcs);

    const firstImgs = $('img').slice(0, 3).toArray();
    const lazyHeroSuspected = firstImgs.some((el) => ($(el).attr('loading') || '').toLowerCase() === 'lazy');
    const hasFetchPriorityHigh = $('img[fetchpriority="high"], link[rel="preload"][as="image"]').length > 0;
    const blockingScriptsInHead = $('head script[src]:not([async]):not([defer]):not([type="module"])').length;

    const issues = [];
    let score = 100;
    if (!htmlLang) { score -= 8; issues.push('WCAG 3.1.1: Missing <html lang> attribute'); }
    if (zoomLocked) { score -= 14; issues.push('WCAG 1.4.4: Viewport locks pinch-to-zoom'); }
    if (missingAltImgs > 0) { score -= Math.min(12, missingAltImgs * 2); issues.push(`WCAG 1.1.1: ${missingAltImgs}/${totalImgs} <img> tags missing alt attribute`); }
    if (unnamedButtons > 0) { score -= Math.min(12, unnamedButtons * 3); issues.push(`WCAG 4.1.2: ${unnamedButtons} button(s) lack accessible text/aria-label`); }
    if (!hasAccessibilityStatementLink) { score -= 6; issues.push('EU EAA: No Accessibility Statement link detected'); }
    if (hasOverlayWidget) { score -= 8; issues.push('EU EAA Risk: Third-party JS accessibility overlay script detected'); }
    if (invalidJsonLdCount > 0) { score -= 10; issues.push(`GMC Schema: ${invalidJsonLdCount} malformed JSON-LD script(s)`); }
    if (!hasReturnPolicy) { score -= 8; issues.push('GMC Schema: Missing MerchantReturnPolicy JSON-LD'); }
    if (!hasShippingDetails) { score -= 8; issues.push('GMC Schema: Missing OfferShippingDetails JSON-LD'); }
    if (lazyHeroSuspected) { score -= 10; issues.push('Mobile LCP: Above-the-fold hero image appears to use loading="lazy"'); }
    if (!hasFetchPriorityHigh) { score -= 5; issues.push('Mobile LCP: No fetchpriority="high" or image preload detected'); }
    if (blockingScriptsInHead > 2) { score -= 6; issues.push(`Render Blocking: ${blockingScriptsInHead} synchronous <script> tags in <head>`); }

    return {
      url, finalUrl, httpStatus: resp.status, ok: resp.ok, ttfbMs, isShopify,
      overallScore: Math.max(0, score), issuesCount: issues.length, issues,
      gmcSchema: { schemaTypes: Array.from(schemaTypes), hasProduct, hasOfferPrice, hasReturnPolicy, hasShippingDetails, hasGtinOrSku, invalidJsonLdCount },
      eaaWcag: { htmlLang: htmlLang || null, zoomLocked, totalImgs, missingAltImgs, unnamedButtons, hasAccessibilityStatementLink, hasOverlayWidget },
      mobileLcp: { lazyHeroSuspected, hasFetchPriorityHigh, blockingScriptsInHead },
    };
  } catch (err) {
    return { url, ok: false, error: err?.message || String(err) };
  }
}

if (process.env.LOCAL_TEST_URL) {
  console.log(JSON.stringify(await auditStoreUrl(process.env.LOCAL_TEST_URL), null, 2));
} else {
  await Actor.init();
  const input = (await Actor.getInput()) || {};
  const urls = Array.isArray(input.urls) ? input.urls : [];
  const maxConcurrency = Math.min(10, Math.max(1, Number(input.maxConcurrency) || 5));
  const timeoutMs = Math.min(30000, Math.max(3000, Number(input.timeoutMs) || 12000));

  const results = await runPool(urls, maxConcurrency, async (u) => {
    const row = await auditStoreUrl(u, timeoutMs);
    row.next_steps_fix = buildNextStepsFix('shopify-gmc-eaa-auditor', row.issuesCount || 0);
    await Actor.pushData(row);
    if (row.ok) await safeCharge('store-audited', 1);
    return row;
  });

  console.log(`Audited ${results.length} store URL(s).`);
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
