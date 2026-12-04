import { Actor } from 'apify';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function parseAppId(raw) {
  const s = String(raw || '').trim();
  if (/^\d{5,15}$/.test(s)) return s;
  const m = s.match(/\/id(\d{5,15})/i) || s.match(/id=(\d{5,15})/i);
  return m ? m[1] : null;
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function lookupAppMetadata(appId, country) {
  try {
    const data = await fetchJson(`https://itunes.apple.com/lookup?id=${encodeURIComponent(appId)}&country=${encodeURIComponent(country)}`);
    const r = Array.isArray(data?.results) && data.results.length ? data.results[0] : null;
    if (!r) return {};
    return {
      appName: r.trackName || null,
      bundleId: r.bundleId || null,
      sellerName: r.sellerName || null,
      averageUserRating: typeof r.averageUserRating === 'number' ? Number(r.averageUserRating.toFixed(3)) : null,
      userRatingCount: typeof r.userRatingCount === 'number' ? r.userRatingCount : null,
      currentAppVersion: r.version || null,
      price: typeof r.price === 'number' ? r.price : null,
      currency: r.currency || null,
      primaryGenreName: r.primaryGenreName || null,
      appStoreUrl: r.trackViewUrl || `https://apps.apple.com/${country}/app/id${appId}`,
    };
  } catch (err) {
    console.warn(`Metadata lookup failed for ${appId} (${country}): ${err.message}`);
    return {};
  }
}

function normalizeEntry(entry, appId, country, meta) {
  const rating = Number(entry?.['im:rating']?.label);
  if (!Number.isFinite(rating)) return null;
  const linkObj = Array.isArray(entry?.link) ? entry.link[0] : entry?.link;
  const reviewUrl = linkObj?.attributes?.href || `https://apps.apple.com/${country}/app/id${appId}`;
  return {
    ok: true,
    appId,
    country,
    reviewId: String(entry?.id?.label || ''),
    author: String(entry?.author?.name?.label || ''),
    authorUrl: String(entry?.author?.uri?.label || ''),
    rating,
    version: String(entry?.['im:version']?.label || ''),
    title: String(entry?.title?.label || ''),
    content: String(entry?.content?.label || ''),
    voteCount: Number(entry?.['im:voteCount']?.label || 0),
    voteSum: Number(entry?.['im:voteSum']?.label || 0),
    updatedAt: String(entry?.updated?.label || ''),
    reviewUrl,
    ...meta,
    fetchedAt: new Date().toISOString(),
  };
}

await Actor.init();

const input = (await Actor.getInput()) || {};
const rawAppIds = Array.isArray(input.appIds) && input.appIds.length ? input.appIds : ['284882215'];
const appIds = [...new Set(rawAppIds.map(parseAppId).filter(Boolean))];
const rawCountries = Array.isArray(input.countries) && input.countries.length ? input.countries : ['us'];
const countries = [...new Set(rawCountries.map((c) => String(c || '').trim().toLowerCase()).filter((c) => /^[a-z]{2}$/.test(c)))].slice(0, 20);
const maxPages = Math.max(1, Math.min(Number(input.maxPagesPerCountry) || 2, 10));
const minRating = Math.max(1, Math.min(Number(input.minRating) || 1, 5));
const maxRating = Math.max(minRating, Math.min(Number(input.maxRating) || 5, 5));
const includeAppMetadata = input.includeAppMetadata !== false;

let totalPushed = 0;

for (const appId of appIds) {
  for (const country of countries) {
    const meta = includeAppMetadata ? await lookupAppMetadata(appId, country) : {};
    const seenIds = new Set();

    for (let page = 1; page <= maxPages; page += 1) {
      const url = `https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
      let feed;
      try {
        const json = await fetchJson(url);
        feed = json?.feed;
      } catch (err) {
        console.warn(`Reviews fetch failed for app=${appId} country=${country} page=${page}: ${err.message}`);
        break;
      }

      const rawEntries = feed?.entry;
      const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
      if (!entries.length) break;

      let pageAdded = 0;
      for (const entry of entries) {
        const item = normalizeEntry(entry, appId, country, meta);
        if (!item) continue;
        if (item.reviewId && seenIds.has(item.reviewId)) continue;
        if (item.rating < minRating || item.rating > maxRating) continue;

        if (item.reviewId) seenIds.add(item.reviewId);
        await Actor.pushData(item);
        totalPushed += 1;
        pageAdded += 1;
        try {
          await Actor.charge({ eventName: 'review-scraped', count: 1 });
        } catch (_e) {}
      }

      if (pageAdded === 0 && entries.length < 5) break;
    }
  }
}

console.log(`Extracted ${totalPushed} iOS App Store reviews across ${appIds.length} app(s) and ${countries.length} country/countries.`);
await Actor.exit();
