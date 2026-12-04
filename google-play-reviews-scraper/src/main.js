import { Actor } from 'apify';
import gplay from 'google-play-scraper';

function parsePackageId(raw) {
  const s = String(raw || '').trim();
  if (/^[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)+$/.test(s)) return s;
  const m = s.match(/[?&]id=([a-zA-Z0-9_.]+)/i);
  return m ? m[1] : null;
}

await Actor.init();

const input = (await Actor.getInput()) || {};
const rawIds = Array.isArray(input.appIds) && input.appIds.length ? input.appIds : ['com.spotify.music'];
const appIds = [...new Set(rawIds.map(parsePackageId).filter(Boolean))];
const rawCountries = Array.isArray(input.countries) && input.countries.length ? input.countries : ['us'];
const countries = [...new Set(rawCountries.map((c) => String(c || '').trim().toLowerCase()).filter((c) => /^[a-z]{2}$/.test(c)))].slice(0, 20);
const lang = String(input.language || 'en').trim().toLowerCase().slice(0, 2) || 'en';
const maxReviews = Math.max(1, Math.min(Number(input.maxReviewsPerApp) || 50, 500));
const minRating = Math.max(1, Math.min(Number(input.minRating) || 1, 5));
const maxRating = Math.max(minRating, Math.min(Number(input.maxRating) || 5, 5));
const includeAppMetadata = input.includeAppMetadata !== false;

let totalPushed = 0;

for (const appId of appIds) {
  for (const country of countries) {
    let meta = {};
    if (includeAppMetadata) {
      try {
        const a = await gplay.app({ appId, lang, country });
        meta = {
          appTitle: a.title || null,
          developer: a.developer || null,
          appScore: typeof a.score === 'number' ? Number(a.score.toFixed(3)) : null,
          appRatingsCount: typeof a.ratings === 'number' ? a.ratings : null,
          installs: a.installs || null,
          genre: a.genre || null,
          price: typeof a.price === 'number' ? a.price : 0,
          currency: a.currency || null,
        };
      } catch (err) {
        console.warn(`App metadata failed for ${appId} (${country}): ${err.message}`);
      }
    }

    let revData = [];
    try {
      const resp = await gplay.reviews({
        appId,
        lang,
        country,
        sort: gplay.sort.NEWEST,
        num: maxReviews,
      });
      revData = Array.isArray(resp?.data) ? resp.data : (Array.isArray(resp) ? resp : []);
    } catch (err) {
      console.warn(`Reviews fetch failed for ${appId} (${country}): ${err.message}`);
      continue;
    }

    for (const r of revData) {
      const rating = Number(r.score);
      if (!Number.isFinite(rating) || rating < minRating || rating > maxRating) continue;
      await Actor.pushData({
        ok: true,
        appId,
        country,
        reviewId: String(r.id || ''),
        author: String(r.userName || ''),
        rating,
        version: r.version || null,
        title: r.title || null,
        content: String(r.text || ''),
        thumbsUp: Number(r.thumbsUp || 0),
        replyContent: r.replyText || null,
        repliedAt: r.replyDate ? new Date(r.replyDate).toISOString() : null,
        publishedAt: r.date ? new Date(r.date).toISOString() : null,
        reviewUrl: r.url || `https://play.google.com/store/apps/details?id=${appId}`,
        ...meta,
        fetchedAt: new Date().toISOString(),
      });
      totalPushed += 1;
      try {
        await Actor.charge({ eventName: 'review-scraped', count: 1 });
      } catch (_e) {}
    }
  }
}

console.log(`Extracted ${totalPushed} Google Play reviews across ${appIds.length} app(s).`);
await Actor.exit();
