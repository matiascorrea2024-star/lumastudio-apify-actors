import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch, normalizePublicUrl, runPool } from './safe_net.js';

const USER_AGENT = 'Mozilla/5.0 (compatible; LumaStudioGDPRAuditor/1.0; +https://matiascorrea2024-star.github.io/lumastudio-seo-tools/)';

// Script URL & DOM container signatures ONLY (never match arbitrary page copy!)
const CMP_SCRIPT_SIGNATURES = [
  ['OneTrust', /cdn\.cookielaw\.org|optanon/i, '#onetrust-consent-sdk, #onetrust-banner-sdk'],
  ['Cookiebot', /consent\.cookiebot\.com/i, '#CybotCookiebotDialog'],
  ['Didomi', /sdk\.privacy-center\.org/i, '#didomi-host'],
  ['Usercentrics', /app\.usercentrics\.eu|web\.cmp\.usercentrics\.eu/i, '#usercentrics-root'],
  ['Complianz', /complianz-gdpr/i, '.cmplz-cookiebanner'],
  ['Axeptio', /static\.axept\.io/i, '#axeptio_overlay'],
  ['Quantcast Choice', /quantcast\.mgr\.consensu\.org/i, '.qc-cmp2-container'],
  ['Shopify Privacy Banner', /shopify-pc__banner|customer-privacy-api/i, '#shopify-pc__banner'],
  ['Iubenda', /cdn\.iubenda\.com\/cs\//i, '#iubenda-cs-banner'],
];

const TRACKER_SIGNATURES = [
  ['Google Analytics / GTM', /googletagmanager\.com\/(gtag|gtm)\.js|google-analytics\.com\/(analytics|g\/collect)/i],
  ['Meta Pixel', /connect\.facebook\.net\/.*fbevents\.js/i],
  ['TikTok Pixel', /analytics\.tiktok\.com/i],
  ['Hotjar', /static\.hotjar\.com/i],
  ['Microsoft Clarity', /clarity\.ms\/tag/i],
  ['LinkedIn Insight', /snap\.licdn\.com\/li\.lms-analytics/i],
  ['Klaviyo', /static\.klaviyo\.com/i],
  ['HubSpot', /js\.hs-scripts\.com|js\.hs-analytics\.net/i],
  ['Pinterest Tag', /s\.pinimg\.com\/ct\/core\.js/i],
];

const TRACKING_COOKIE_RE = /^(_ga|_gid|_gat|_fbp|_fbc|_ttp|_tt_enable_cookie|_hj|_clck|_clsk|_pin_unauth|hubspotutk|li_gc|__utm)/i;

async function safeCharge(eventName, count = 1) {
  try {
    if (typeof Actor.charge === 'function') await Actor.charge({ eventName, count });
  } catch (_e) {}
}

export async function auditGdprUrl(rawUrl) {
  const url = normalizePublicUrl(rawUrl);
  if (!url) return { url: rawUrl, ok: false, error: 'Invalid or blocked URL' };
  try {
    const { resp, finalUrl, text: html, allSetCookies } = await safeFetch(url, { timeoutMs: 12000, userAgent: USER_AGENT });
    const $ = cheerio.load(html);

    const parsedCookies = allSetCookies.map((c) => {
      const parts = c.split(';').map((x) => x.trim());
      const name = (parts[0] || '').split('=')[0].trim();
      const flags = parts.slice(1).map((x) => x.toLowerCase());
      return {
        name,
        isKnownTracker: TRACKING_COOKIE_RE.test(name),
        secure: flags.includes('secure'),
        httpOnly: flags.includes('httponly'),
        sameSite: (flags.find((f) => f.startsWith('samesite=')) || 'unspecified').replace('samesite=', ''),
      };
    });

    const scriptSrcs = $('script[src]').toArray().map((el) => $(el).attr('src') || '').join('\n');
    const inlineScripts = $('script:not([src])').toArray().map((el) => $(el).html() || '').join('\n').slice(0, 120000);

    const cmpDetected = CMP_SCRIPT_SIGNATURES
      .filter(([, srcRe, domSel]) => srcRe.test(scriptSrcs) || (domSel && $(domSel).length > 0))
      .map(([name]) => name);

    const trackersDetected = TRACKER_SIGNATURES
      .filter(([, re]) => re.test(scriptSrcs) || re.test(inlineScripts))
      .map(([name]) => name);

    // Require explicit 'denied' default in gtag('consent','default',{...}) for Consent Mode v2
    const cmMatch = inlineScripts.match(/gtag\s*\(\s*['"]consent['"]\s*,\s*['"]default['"]\s*,\s*\{([\s\S]{0,600}?)\}/i);
    const hasConsentModeV2Denied = Boolean(
      cmMatch && /(ad_storage|analytics_storage)\s*:\s*['"]denied['"]/i.test(cmMatch[1])
    );

    const hasPrivacyPolicyLink = $('a').toArray().some((el) => /privacy|datenschutz|confidentialit/i.test($(el).text() + ' ' + ($(el).attr('href') || '')));

    const trackerCookies = parsedCookies.filter((c) => c.isKnownTracker);
    const hasGoogleTracker = trackersDetected.some((t) => t.startsWith('Google Analytics'));
    const nonGoogleTrackers = trackersDetected.filter((t) => !t.startsWith('Google Analytics'));

    let riskLevel = 'LOW';
    const findings = [];
    if (trackerCookies.length > 0) {
      riskLevel = 'HIGH';
      findings.push(`Sets ${trackerCookies.length} known tracking cookie(s) via HTTP Set-Cookie before consent: ${trackerCookies.map((c) => c.name).join(', ')}`);
    }
    if (trackersDetected.length > 0 && cmpDetected.length === 0) {
      riskLevel = 'HIGH';
      findings.push(`Loads ${trackersDetected.length} third-party tracker(s) (${trackersDetected.join(', ')}) with no detected CMP banner`);
    } else if (trackersDetected.length > 0 && cmpDetected.length > 0) {
      if (hasGoogleTracker && !hasConsentModeV2Denied) {
        if (riskLevel === 'LOW') riskLevel = 'MEDIUM';
        findings.push('Google Analytics / GTM detected without explicit Consent Mode v2 default "denied" block in initial HTML');
      }
      if (nonGoogleTrackers.length > 0) {
        if (riskLevel === 'LOW') riskLevel = 'MEDIUM';
        findings.push(`Non-Google third-party trackers present in initial HTML (${nonGoogleTrackers.join(', ')}) — verify CMP gates execution prior to opt-in`);
      }
    }
    if (!hasPrivacyPolicyLink) {
      if (riskLevel === 'LOW') riskLevel = 'MEDIUM';
      findings.push('No Privacy Policy / Datenschutz link detected on page');
    }

    return {
      url, finalUrl, httpStatus: resp.status, ok: resp.ok,
      riskLevel, findings, cmpDetected, trackersDetected,
      hasConsentModeV2Denied, hasPrivacyPolicyLink,
      initialHttpCookiesCount: parsedCookies.length,
      initialHttpCookies: parsedCookies,
    };
  } catch (err) {
    return { url, ok: false, error: err?.message || String(err) };
  }
}

if (process.env.LOCAL_TEST_URL) {
  console.log(JSON.stringify(await auditGdprUrl(process.env.LOCAL_TEST_URL), null, 2));
} else {
  await Actor.init();
  const input = (await Actor.getInput()) || {};
  const urls = Array.isArray(input.urls) ? input.urls : [];
  const maxConcurrency = Math.min(10, Math.max(1, Number(input.maxConcurrency) || 5));

  const results = await runPool(urls, maxConcurrency, async (u) => {
    const row = await auditGdprUrl(u);
    row.next_steps_fix = buildNextStepsFix('gdpr-cookie-tracker-auditor', (row.findings ? row.findings.length : 0));
    await Actor.pushData(row);
    if (row.ok) await safeCharge('site-audited', 1);
    return row;
  });

  console.log(`Audited ${results.length} site URL(s) for GDPR compliance.`);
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
