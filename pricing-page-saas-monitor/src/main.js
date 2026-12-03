import crypto from 'node:crypto';
import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch } from './safe_net.js';

// Avoid matching valuation/TAM shorthand like "$100M", "$50B", "$10k"
const PRICE_RE = /(?:(US\$|CA\$|AU\$|NZ\$|[$€£¥])\s?(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\d|[kmbKMB]\b)|(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\d|[kmbKMB]\b)\s?(USD|EUR|GBP|CAD|AUD)\b)\s*(?:\/\s*(mo(?:nth)?|yr|year|seat|user|wk|week|day|once|lifetime)\b|per\s+(month|year|seat|user|week)\b)?/gi;

const CURRENCY_MAP = {
  '$': 'USD',
  'US$': 'USD',
  'CA$': 'CAD',
  'AU$': 'AUD',
  'NZ$': 'NZD',
  '€': 'EUR',
  '£': 'GBP',
  '¥': 'JPY',
};

function normalizePeriod(raw) {
  const s = (raw || '').toLowerCase();
  if (!s) return 'unspecified';
  if (s.startsWith('mo')) return 'monthly';
  if (s.startsWith('y')) return 'annual';
  if (s.startsWith('w')) return 'weekly';
  if (s === 'once' || s === 'lifetime') return 'one-time';
  return s;
}

function extractSpacedText($, $root) {
  const parts = [];
  function walk(node) {
    if (!node) return;
    if (node.type === 'text') {
      const t = (node.data || '').trim();
      if (t) parts.push(t);
      return;
    }
    if (node.children) {
      for (const ch of node.children) walk(ch);
    }
  }
  $root.each((_, el) => walk(el));
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function extractPricesFromText(text) {
  const found = [];
  const seen = new Set();
  PRICE_RE.lastIndex = 0;
  let m;
  while ((m = PRICE_RE.exec(text)) !== null) {
    const sym = m[1] || m[4] || '$';
    const numStr = (m[2] || m[3] || '').replace(/,/g, '');
    const amount = Number(numStr);
    if (!Number.isFinite(amount) || amount > 1_000_000) continue;
    const currency = CURRENCY_MAP[sym.toUpperCase()] || CURRENCY_MAP[sym] || sym.toUpperCase();
    const period = normalizePeriod(m[5] || m[6]);
    const key = `${currency}:${amount}:${period}`;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ currency, amount, period, raw: m[0].trim() });
    if (found.length >= 25) break;
  }
  return found;
}

function extractTierCards($) {
  const tiers = [];
  const seenNames = new Set();
  const cardSelector = 'article, div[class*="tier"], div[class*="plan"], div[class*="card"], div[class*="price"], div[class*="pricing"], section';

  $(cardSelector).each((_, el) => {
    if (tiers.length >= 12) return;
    const $el = $(el);
    // Reject outer wrapper containers that hold multiple pricing cards or > 2 headings
    const nestedCards = $el.find('article, div[class*="tier"], div[class*="plan"], div[class*="card"]').length;
    if (nestedCards > 1) return;
    const headings = $el.find('h1, h2, h3, h4');
    if (headings.length === 0 || headings.length > 2) return;

    const text = extractSpacedText($, $el);
    if (text.length < 20 || text.length > 1400) return;

    const prices = extractPricesFromText(text);
    const hasCustomEnterprise = /\b(?:custom pricing|contact sales|talk to sales|enterprise)\b/i.test(text);
    const hasFreePlan = /\b(?:free forever|free plan|start free|\$0\b|0\/mo)\b/i.test(text);
    if (!prices.length && !hasCustomEnterprise && !hasFreePlan) return;

    const heading = extractSpacedText($, headings.first());
    if (!heading || heading.length > 60) return;
    const hKey = heading.toLowerCase();
    if (seenNames.has(hKey)) return;
    seenNames.add(hKey);

    const cta = $el.find('a, button').filter((__, btn) => {
      const t = $(btn).text().replace(/\s+/g, ' ').trim();
      return t.length >= 2 && t.length <= 45;
    }).first().text().replace(/\s+/g, ' ').trim() || null;

    tiers.push({
      name: heading,
      prices: prices.slice(0, 4),
      isFreeTier: hasFreePlan || prices.some((p) => p.amount === 0),
      isCustomEnterprise: hasCustomEnterprise,
      cta,
    });
  });

  return tiers;
}

async function monitorPricingPage(rawUrl, timeoutMs) {
  const res = await safeFetch(rawUrl, { timeoutMs, maxBytes: 1_500_000 });
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 400) {
    throw new Error(`HTTP ${status} fetching pricing URL`);
  }

  const html = res.text || '';
  const $ = cheerio.load(html);
  $('script, style, noscript, svg').remove();

  const title = $('title').first().text().replace(/\s+/g, ' ').trim();
  const bodyText = extractSpacedText($, $('body'));
  const allPrices = extractPricesFromText(bodyText);
  const tiers = extractTierCards($);

  const hasFreeTrial = /\b(?:\d+[- ]?day free trial|free trial|try free|no credit card required)\b/i.test(bodyText);
  const hasFreemium = /\b(?:free forever|free plan|free tier|\$0\s*\/\s*mo)\b/i.test(bodyText);
  const hasAnnualDiscount = /\b(?:save \d+%|billed annually|annual billing|yearly billing|2 months free)\b/i.test(bodyText);
  const hasEnterpriseTier = /\b(?:enterprise|contact sales|custom pricing)\b/i.test(bodyText);
  const hasOneTimeOption = /\b(?:one[- ]?time|lifetime|pay once)\b/i.test(bodyText);

  const currencies = [...new Set(allPrices.map((p) => p.currency))];
  const numericAmounts = allPrices.map((p) => p.amount).filter((n) => n > 0);
  const minPaidPrice = numericAmounts.length ? Math.min(...numericAmounts) : null;
  const maxPaidPrice = numericAmounts.length ? Math.max(...numericAmounts) : null;

  const fingerprintPayload = JSON.stringify({
    prices: allPrices.map((p) => `${p.currency}:${p.amount}:${p.period}`).sort(),
    tiers: tiers.map((t) => `${t.name}:${t.prices.map((p) => p.amount).join(',')}`).sort(),
    flags: [hasFreeTrial, hasFreemium, hasAnnualDiscount, hasEnterpriseTier, hasOneTimeOption],
  });
  const pricingFingerprint = crypto.createHash('sha256').update(fingerprintPayload).digest('hex').slice(0, 16);

  return {
    url: rawUrl,
    finalUrl: res.finalUrl,
    httpStatus: status,
    ok: true,
    title,
    pricingFingerprint,
    currencies,
    minPaidPrice,
    maxPaidPrice,
    priceCount: allPrices.length,
    detectedPrices: allPrices,
    tiers,
    hasFreeTrial,
    hasFreemium,
    hasAnnualDiscount,
    hasEnterpriseTier,
    hasOneTimeOption,
    checkedAt: new Date().toISOString(),
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const urls = Array.isArray(input.urls) ? input.urls.filter((u) => typeof u === 'string' && u.trim()) : [];
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 5, 1), 15);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 30000);

if (!urls.length) {
  await Actor.fail('Input "urls" must be a non-empty array of HTTP/HTTPS pricing page URLs.');
}

const results = [];
let idx = 0;

async function worker() {
  while (idx < urls.length) {
    const cur = urls[idx++];
    let row;
    try {
      row = await monitorPricingPage(cur, timeoutMs);
    } catch (err) {
      row = {
        url: cur,
        finalUrl: null,
        httpStatus: 0,
        ok: false,
        pricingFingerprint: null,
        minPaidPrice: null,
        maxPaidPrice: null,
        currencies: [],
        hasFreeTrial: false,
        hasAnnualDiscount: false,
        error: String(err?.message || err),
      };
    }
    results.push(row);
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'pricing-page-checked', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, urls.length) }, () => worker()));
await Actor.setValue('OUTPUT', {
  total: results.length,
  succeeded: results.filter((r) => r.ok).length,
});
await Actor.exit();
