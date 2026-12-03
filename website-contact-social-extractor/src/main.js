import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch, normalizePublicUrl, runPool } from './safe_net.js';

const USER_AGENT = 'Mozilla/5.0 (compatible; LumaStudioContactExtractor/1.0; +https://matiascorrea2024-star.github.io/lumastudio-seo-tools/)';
const JUNK_EMAIL_RE = /(noreply|no-reply|donotreply|example\.com|sentry\.io|wixpress\.com|@2x\.|@3x\.|\.png$|\.jpg$|\.webp$|\.svg$|\.gif$|email-protection#)/i;
const EMAIL_GLOBAL_RE = /\b[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,15}\b/g;
const EMAIL_EXACT_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,15}$/;

const SOCIAL_PATTERNS = [
  ['linkedin', /^https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[^/?#\s]+/i],
  ['twitter', /^https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/(?!intent|share|home)[A-Za-z0-9_]{1,30}/i],
  ['instagram', /^https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|reel\/|explore)[A-Za-z0-9._]{1,30}/i],
  ['facebook', /^https?:\/\/(?:www\.)?facebook\.com\/(?!sharer|share\.php)[A-Za-z0-9.\-_]{2,60}/i],
  ['youtube', /^https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/|user\/)[^/?#\s]+/i],
  ['tiktok', /^https?:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9._]+/i],
  ['github', /^https?:\/\/(?:www\.)?github\.com\/[A-Za-z0-9_-]{1,39}(?:\/[A-Za-z0-9._-]+)?/i],
];

// Structural/asset signatures only (avoids blog-copy false positives)
const TECH_SIGNATURES = [
  ['Shopify', /cdn\.shopify\.com|Shopify\.theme/i],
  ['WordPress', /wp-content\/|wp-includes\//i],
  ['WooCommerce', /wp-content\/plugins\/woocommerce|wc-blocks-|woocommerce-cart-fragments|wc_add_to_cart_params/i],
  ['Webflow', /assets\.website-files\.com|cdn\.prod\.website-files\.com|w-webflow-badge/i],
  ['Next.js', /_next\/static\/|__NEXT_DATA__/i],
  ['Wix', /static\.wixstatic\.com/i],
  ['Squarespace', /static1\.squarespace\.com/i],
  ['Framer', /framerusercontent\.com/i],
  ['HubSpot', /js\.hs-scripts\.com|js\.hs-analytics\.net/i],
  ['Klaviyo', /static\.klaviyo\.com/i],
  ['Stripe', /js\.stripe\.com/i],
];

async function safeCharge(eventName, count = 1) {
  try {
    if (typeof Actor.charge === 'function') await Actor.charge({ eventName, count });
  } catch (_e) {}
}

function extractContactsFromHtml(html, baseUrl) {
  const $ = cheerio.load(html);
  const emails = new Set();
  const phonesByDigits = new Map();
  const socials = {};
  let preferredContactUrl = null;
  let fallbackAboutUrl = null;

  $('a[href]').each((_, el) => {
    const rawHref = ($(el).attr('href') || '').trim();
    if (!rawHref) return;
    if (/^mailto:/i.test(rawHref)) {
      const addrPart = decodeURIComponent(rawHref.replace(/^mailto:/i, '').split('?')[0]);
      for (const piece of addrPart.split(/[,;]/)) {
        const em = piece.trim().toLowerCase();
        if (em && EMAIL_EXACT_RE.test(em) && !JUNK_EMAIL_RE.test(em) && emails.size < 15) {
          emails.add(em);
        }
      }
      return;
    }
    if (/^tel:/i.test(rawHref)) {
      const ph = decodeURIComponent(rawHref.replace(/^tel:(?:\/\/)?/i, '').split(/[?;]/)[0]).trim();
      const digits = ph.replace(/\D/g, '');
      if (digits.length >= 7 && digits.length <= 16 && !phonesByDigits.has(digits) && phonesByDigits.size < 8) {
        phonesByDigits.set(digits, ph);
      }
      return;
    }
    const resolved = normalizePublicUrl(rawHref, baseUrl);
    if (!resolved) return;
    for (const [netName, re] of SOCIAL_PATTERNS) {
      if (!socials[netName] && re.test(resolved)) socials[netName] = resolved;
    }
    try {
      const u = new URL(resolved);
      const b = new URL(baseUrl);
      if (u.origin === b.origin) {
        const linkText = $(el).text().trim().toLowerCase();
        if (!preferredContactUrl && (/\/(contact|contact-us|impressum|kontakt)(\/|$)/i.test(u.pathname) || /\b(contact|impressum|kontakt)\b/.test(linkText))) {
          preferredContactUrl = resolved;
        } else if (!fallbackAboutUrl && /\/(about|about-us)(\/|$)/i.test(u.pathname)) {
          fallbackAboutUrl = resolved;
        }
      }
    } catch (_e) {}
  });

  // Insert whitespace between adjacent tags before extracting visible text so <p>a@b.com</p><p>Info</p> never glues TLDs
  const spacedHtml = html
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const $txt = cheerio.load(`<body>${spacedHtml}</body>`);
  const visibleText = $txt('body').text() || '';
  for (const m of visibleText.matchAll(EMAIL_GLOBAL_RE)) {
    const em = m[0].toLowerCase();
    if (EMAIL_EXACT_RE.test(em) && !JUNK_EMAIL_RE.test(em) && emails.size < 15) emails.add(em);
  }

  return {
    emails: Array.from(emails),
    phones: Array.from(phonesByDigits.values()),
    socials,
    contactPageUrl: preferredContactUrl || fallbackAboutUrl,
  };
}

export async function extractSiteContacts(rawUrl, checkContactPage = true) {
  const url = normalizePublicUrl(rawUrl);
  if (!url) return { url: rawUrl, ok: false, error: 'Invalid or blocked URL' };
  try {
    const { resp, finalUrl, text: html } = await safeFetch(url, { timeoutMs: 12000, userAgent: USER_AGENT });
    const $ = cheerio.load(html);
    const title = ($('title').first().text() || '').trim();
    const techStack = TECH_SIGNATURES.filter(([, re]) => re.test(html)).map(([name]) => name);

    const primary = extractContactsFromHtml(html, finalUrl);
    const emails = new Set(primary.emails);
    const phones = new Set(primary.phones);
    const socials = { ...primary.socials };
    let contactPageChecked = false;

    if (checkContactPage && emails.size === 0 && primary.contactPageUrl && primary.contactPageUrl !== finalUrl) {
      try {
        const cResp = await safeFetch(primary.contactPageUrl, { timeoutMs: 8000, userAgent: USER_AGENT });
        if (cResp.resp.ok) {
          contactPageChecked = true;
          const sec = extractContactsFromHtml(cResp.text, cResp.finalUrl);
          sec.emails.forEach((e) => emails.add(e));
          sec.phones.forEach((p) => phones.add(p));
          for (const [k, v] of Object.entries(sec.socials)) {
            if (!socials[k]) socials[k] = v;
          }
        }
      } catch (_e) {}
    }

    return {
      url, finalUrl, httpStatus: resp.status, ok: resp.ok, title,
      emails: Array.from(emails).slice(0, 15),
      phones: Array.from(phones).slice(0, 8),
      socials,
      techStack,
      contactPageUrl: primary.contactPageUrl,
      contactPageChecked,
    };
  } catch (err) {
    return { url, ok: false, error: err?.message || String(err) };
  }
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const urls = Array.isArray(input.urls) ? input.urls : [];
const checkContactPage = input.checkContactPage !== false;
const maxConcurrency = Math.min(10, Math.max(1, Number(input.maxConcurrency) || 5));

const results = await runPool(urls, maxConcurrency, async (u) => {
  const row = await extractSiteContacts(u, checkContactPage);
  await Actor.pushData(row);
  if (row.ok) await safeCharge('site-enriched', 1);
  return row;
});

console.log(`Enriched ${results.length} website(s).`);
await Actor.exit();
