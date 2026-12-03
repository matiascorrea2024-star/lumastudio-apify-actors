import { Actor } from 'apify';
import { safeFetch } from './safe_net.js';

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function toNum(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

async function scrapeStore(rawUrl, maxProducts, timeoutMs) {
  let origin;
  try {
    const trimmed = String(rawUrl || '').trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:/i.test(trimmed)) {
      throw new Error(`Unsupported URL scheme: ${rawUrl}`);
    }
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (!/^https?:$/i.test(u.protocol)) throw new Error(`Unsupported URL scheme: ${rawUrl}`);
    origin = u.origin;
  } catch (e) {
    throw new Error(e?.message || `Invalid store URL: ${rawUrl}`);
  }

  const products = [];
  const seenIds = new Set();
  const limit = Math.min(maxProducts, 250);
  const maxPages = Math.ceil(maxProducts / limit);

  for (let page = 1; page <= maxPages && products.length < maxProducts; page++) {
    const endpoint = `${origin}/products.json?limit=${limit}&page=${page}`;
    const res = await safeFetch(endpoint, { timeoutMs, maxBytes: 4_000_000 });
    const status = res.resp?.status ?? 0;
    if (status < 200 || status >= 300) {
      if (page === 1) throw new Error(`HTTP ${status} from ${endpoint} (not a public Shopify /products.json store)`);
      break;
    }
    let doc;
    try {
      doc = JSON.parse(res.text || '');
    } catch {
      if (page === 1) throw new Error(`Endpoint ${endpoint} did not return valid JSON`);
      break;
    }
    if (!doc || !Array.isArray(doc.products)) {
      if (page === 1) throw new Error(`Missing "products" array in ${endpoint}`);
      break;
    }
    if (doc.products.length === 0) break;

    let addedOnPage = 0;
    for (const p of doc.products) {
      if (products.length >= maxProducts) break;
      const pid = p.id ?? p.handle;
      if (pid != null && seenIds.has(String(pid))) continue;
      if (pid != null) seenIds.add(String(pid));
      addedOnPage++;

      const variants = Array.isArray(p.variants) ? p.variants : [];
      const prices = variants.map((v) => toNum(v.price)).filter((n) => n !== null);
      const comparePrices = variants.map((v) => toNum(v.compare_at_price)).filter((n) => n !== null && n > 0);
      const hasAvailabilityField = variants.some((v) => typeof v.available === 'boolean');
      const inStockVariants = variants.filter((v) => v.available === true).length;
      const tags = Array.isArray(p.tags)
        ? p.tags.map((t) => String(t).trim()).filter(Boolean)
        : String(p.tags || '').split(',').map((t) => t.trim()).filter(Boolean);

      products.push({
        ok: true,
        storeOrigin: origin,
        productId: p.id,
        handle: p.handle || null,
        url: p.handle ? `${origin}/products/${p.handle}` : origin,
        title: String(p.title || '').trim(),
        vendor: p.vendor || null,
        productType: p.product_type || null,
        price: prices.length ? Math.min(...prices) : null,
        maxPrice: prices.length ? Math.max(...prices) : null,
        compareAtPrice: comparePrices.length ? Math.max(...comparePrices) : null,
        inStock: hasAvailabilityField ? inStockVariants > 0 : null,
        inStockVariants: hasAvailabilityField ? inStockVariants : null,
        variantCount: variants.length,
        skus: variants.map((v) => v.sku).filter(Boolean).slice(0, 20),
        tags: tags.slice(0, 25),
        images: (Array.isArray(p.images) ? p.images : []).map((im) => im.src).filter(Boolean).slice(0, 10),
        publishedAt: p.published_at || null,
        updatedAt: p.updated_at || null,
        description: stripHtml(p.body_html).slice(0, 500),
      });
    }
    if (addedOnPage === 0 || doc.products.length < limit) break;
  }

  return products;
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const storeUrls = Array.isArray(input.storeUrls) ? input.storeUrls.filter((u) => typeof u === 'string' && u.trim()) : [];
const maxProductsPerStore = Math.min(Math.max(Number(input.maxProductsPerStore) || 100, 1), 1000);
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 4, 1), 10);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 15000, 3000), 30000);

if (!storeUrls.length) {
  await Actor.fail('Input "storeUrls" must be a non-empty array of public Shopify store URLs.');
  process.exit(1);
}

let totalProducts = 0;
let storesSucceeded = 0;
const storeErrors = [];
let idx = 0;

async function worker() {
  while (idx < storeUrls.length) {
    const cur = storeUrls[idx++];
    try {
      const items = await scrapeStore(cur, maxProductsPerStore, timeoutMs);
      storesSucceeded++;
      if (items.length) {
        await Actor.pushData(items);
        totalProducts += items.length;
        try {
          await Actor.charge({ eventName: 'product-scraped', count: items.length });
        } catch {
          // Free / local runs ignore charge
        }
      }
    } catch (err) {
      storeErrors.push({ storeUrl: cur, error: String(err?.message || err) });
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, storeUrls.length) }, () => worker()));
await Actor.setValue('OUTPUT', {
  storesRequested: storeUrls.length,
  storesSucceeded,
  totalProducts,
  storeErrors,
});
await Actor.exit();
