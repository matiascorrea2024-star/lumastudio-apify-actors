import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch } from './safe_net.js';

function normalizeAvailability(raw) {
  const s = String(raw || '').toLowerCase();
  if (!s) return null;
  if (s.includes('instock') || s.includes('in_stock') || s === 'available') return 'InStock';
  if (s.includes('outofstock') || s.includes('out_of_stock') || s.includes('soldout')) return 'OutOfStock';
  if (s.includes('preorder') || s.includes('pre_order')) return 'PreOrder';
  if (s.includes('backorder')) return 'BackOrder';
  return String(raw).split('/').pop();
}

function toNum(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const s = v.trim();
    // Extract first numeric price token (handles "$19.99-$29.99", "EUR 49,99", "1.299,50", "1,299.50")
    const m = s.match(/-?\d[\d.,]*/);
    if (!m) return null;
    let tok = m[0];
    if (/^\-?\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(tok) || /^\-?\d+,\d{1,2}$/.test(tok)) {
      tok = tok.replace(/\./g, '').replace(',', '.');
    } else {
      tok = tok.replace(/,/g, '');
    }
    const n = Number(tok);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function collectProductsFromJsonLd($) {
  const products = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const rawType = node['@type'];
    const types = (Array.isArray(rawType) ? rawType : [rawType])
      .filter(Boolean)
      .map((t) => String(t).replace(/^https?:\/\/schema\.org\//i, '').toLowerCase());
    if (types.includes('product') || types.includes('productgroup')) {
      products.push(node);
    }
    if (Array.isArray(node['@graph'])) walk(node['@graph']);
    if (node.mainEntity) walk(node.mainEntity);
  };

  $('script').each((_, el) => {
    const t = ($(el).attr('type') || '').trim().toLowerCase();
    if (!t.startsWith('application/ld+json')) return;
    try {
      const raw = $(el).text().trim();
      if (raw) walk(JSON.parse(raw));
    } catch {
      // skip invalid JSON-LD
    }
  });
  return products;
}

function extractOffers(prod) {
  const offers = [];
  const pushOffer = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(pushOffer);
    if (Array.isArray(o.offers)) o.offers.forEach(pushOffer);
    if (o.price !== undefined || o.lowPrice !== undefined || o.priceSpecification) {
      offers.push(o);
    }
  };
  if (prod.offers) pushOffer(prod.offers);
  if (Array.isArray(prod.hasVariant)) {
    for (const v of prod.hasVariant) {
      if (v && v.offers) pushOffer(v.offers);
    }
  }
  return offers;
}

function resolveAbsUrl(u, base) {
  try {
    return new URL(u, base).toString();
  } catch {
    return null;
  }
}

async function extractProduct(rawUrl, timeoutMs) {
  const res = await safeFetch(rawUrl, { timeoutMs, maxBytes: 2_000_000 });
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 400) {
    throw new Error(`HTTP ${status} fetching product URL`);
  }

  const html = res.text || '';
  const $ = cheerio.load(html);
  const products = collectProductsFromJsonLd($);
  const primary = products[0] || null;

  const getMeta = (prop) => {
    let val = '';
    $('meta').each((_, el) => {
      if (val) return;
      const p = ($(el).attr('property') || $(el).attr('name') || '').trim().toLowerCase();
      if (p === prop) val = ($(el).attr('content') || '').trim();
    });
    return val || null;
  };

  const offers = primary ? extractOffers(primary) : [];
  const prices = [];
  let currency = null;
  let availability = null;
  let hasShippingDetails = false;
  let hasReturnPolicy = false;

  for (const o of offers) {
    const spec = Array.isArray(o.priceSpecification) ? o.priceSpecification[0] : o.priceSpecification;
    const p = toNum(o.price ?? spec?.price);
    const lo = toNum(o.lowPrice ?? spec?.minPrice);
    const hi = toNum(o.highPrice ?? spec?.maxPrice);
    if (p !== null) prices.push(p);
    if (lo !== null) prices.push(lo);
    if (hi !== null) prices.push(hi);
    if (!currency && (o.priceCurrency || spec?.priceCurrency)) {
      currency = String(o.priceCurrency || spec.priceCurrency).toUpperCase();
    }
    if (!availability && o.availability) availability = normalizeAvailability(o.availability);
    if (o.shippingDetails) hasShippingDetails = true;
    if (o.hasMerchantReturnPolicy) hasReturnPolicy = true;
  }

  const ogPrice = toNum(getMeta('product:price:amount') || getMeta('og:price:amount'));
  if (!prices.length && ogPrice !== null) prices.push(ogPrice);
  if (!currency) currency = (getMeta('product:price:currency') || getMeta('og:price:currency') || '').toUpperCase() || null;
  if (!availability) availability = normalizeAvailability(getMeta('product:availability') || getMeta('og:availability'));

  const price = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;

  const brandRaw = primary?.brand;
  const brand = typeof brandRaw === 'string'
    ? brandRaw.trim()
    : (brandRaw?.name ? String(brandRaw.name).trim() : getMeta('product:brand'));

  const gtin = primary?.gtin13 || primary?.gtin12 || primary?.gtin14 || primary?.gtin8 || primary?.gtin || primary?.isbn || null;
  const sku = primary?.sku || primary?.hasVariant?.[0]?.sku || null;
  const mpn = primary?.mpn || null;

  const agg = primary?.aggregateRating || null;
  const ratingValue = toNum(agg?.ratingValue);
  const reviewCount = toNum(agg?.reviewCount ?? agg?.ratingCount);

  const imgSet = new Set();
  const addImg = (item) => {
    if (!item) return;
    if (typeof item === 'string') {
      const abs = resolveAbsUrl(item, res.finalUrl);
      if (abs) imgSet.add(abs);
    } else if (Array.isArray(item)) {
      item.forEach(addImg);
    } else if (typeof item === 'object' && (item.url || item.contentUrl)) {
      addImg(item.url || item.contentUrl);
    }
  };
  if (primary?.image) addImg(primary.image);
  const ogImg = getMeta('og:image');
  if (ogImg) addImg(ogImg);

  const platform = /cdn\.shopify\.com|Shopify\.theme/i.test(html)
    ? 'Shopify'
    : /\/wp-content\/plugins\/woocommerce\/|woocommerce-page/i.test(html)
      ? 'WooCommerce'
      : /cdn\d*\.bigcommerce\.com/i.test(html)
        ? 'BigCommerce'
        : /Magento_Ui\/js/i.test(html)
          ? 'Magento'
          : 'Other';

  const name = (primary?.name ? String(primary.name) : getMeta('og:title') || $('h1').first().text() || $('title').first().text()).replace(/\s+/g, ' ').trim() || null;
  const description = (primary?.description ? String(primary.description) : getMeta('og:description') || getMeta('description') || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500) || null;
  const canonical = ($('link[rel="canonical"]').attr('href') || '').trim() || null;

  return {
    url: rawUrl,
    finalUrl: res.finalUrl,
    httpStatus: status,
    ok: true,
    platform,
    hasProductJsonLd: Boolean(primary),
    name,
    brand,
    sku,
    gtin,
    mpn,
    price,
    maxPrice,
    currency,
    availability,
    ratingValue,
    reviewCount,
    variantCount: Array.isArray(primary?.hasVariant) ? primary.hasVariant.length : offers.length,
    hasShippingDetails,
    hasReturnPolicy,
    images: [...imgSet].slice(0, 10),
    description,
    canonical,
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const urls = Array.isArray(input.urls) ? input.urls.filter((u) => typeof u === 'string' && u.trim()) : [];
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 6, 1), 15);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 30000);

if (!urls.length) {
  await Actor.fail('Input "urls" must be a non-empty array of product page URLs.');
  process.exit(1);
}

const results = [];
let idx = 0;

async function worker() {
  while (idx < urls.length) {
    const cur = urls[idx++];
    let row;
    try {
      row = await extractProduct(cur, timeoutMs);
    } catch (err) {
      row = {
        url: cur,
        finalUrl: null,
        httpStatus: 0,
        ok: false,
        platform: 'Unknown',
        hasProductJsonLd: false,
        name: null,
        price: null,
        currency: null,
        availability: null,
        error: String(err?.message || err),
      };
    }
    results.push(row);
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'product-extracted', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, urls.length) }, () => worker()));
const okRows = results.filter((r) => r.ok);
await Actor.setValue('OUTPUT', {
  total: results.length,
  succeeded: okRows.length,
  withProductJsonLd: okRows.filter((r) => r.hasProductJsonLd).length,
});
await Actor.exit();
