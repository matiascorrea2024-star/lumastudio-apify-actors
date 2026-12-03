import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch } from './safe_net.js';

function cleanSummary(raw) {
  if (!raw) return '';
  const $ = cheerio.load(`<div>${raw}</div>`);
  return $('div').text().replace(/\s+/g, ' ').trim().slice(0, 400);
}

function parseDateIso(raw) {
  if (!raw) return null;
  const d = new Date(String(raw).trim());
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function localName(el) {
  const n = (el?.name || '').toLowerCase();
  const idx = n.indexOf(':');
  return idx >= 0 ? n.slice(idx + 1) : n;
}

function directChildText($, el, targetLocal) {
  const kids = $(el).children().toArray();
  for (const k of kids) {
    if (localName(k) === targetLocal) {
      return $(k).text().trim();
    }
  }
  return '';
}

function parseJsonFeed(text, feedUrl) {
  const doc = JSON.parse(text);
  const isJsonFeedVersion = typeof doc?.version === 'string' && doc.version.toLowerCase().includes('jsonfeed.org');
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.items) || (!isJsonFeedVersion && doc.items.length === 0)) {
    throw new Error('URL returned JSON that is not a valid JSON Feed');
  }
  const feedTitle = String(doc.title || feedUrl).trim();
  const items = doc.items;
  return {
    feedTitle,
    items: items.map((it) => ({
      title: String(it.title || '').trim(),
      link: it.url || it.external_url || '',
      publishedAt: parseDateIso(it.date_published || it.date_modified),
      author: it.authors?.[0]?.name || it.author?.name || null,
      summary: cleanSummary(it.summary || it.content_text || it.content_html || ''),
      categories: Array.isArray(it.tags) ? it.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    })),
  };
}

function parseXmlFeed(text, feedUrl) {
  const $ = cheerio.load(text, { xmlMode: true });
  const root = $.root().children().filter((_, el) => el.type === 'tag').first();
  const rootLocal = localName(root[0]);
  if (!['feed', 'rss', 'rdf'].includes(rootLocal)) {
    throw new Error(`URL returned non-feed document (root tag: <${rootLocal || 'none'}>)`);
  }

  if (rootLocal === 'feed') {
    // Atom feed
    const feedTitle = directChildText($, root[0], 'title') || feedUrl;
    const entries = [];
    root.children().each((_, el) => {
      if (localName(el) !== 'entry') return;
      const $el = $(el);
      const title = directChildText($, el, 'title');
      let link = '';
      $el.children().each((__, ch) => {
        if (localName(ch) === 'link') {
          const rel = ($(ch).attr('rel') || 'alternate').toLowerCase();
          const href = ($(ch).attr('href') || '').trim();
          if (href && (!link || rel === 'alternate')) link = href;
        }
      });
      const publishedAt = parseDateIso(directChildText($, el, 'published') || directChildText($, el, 'updated'));
      let author = null;
      $el.children().each((__, ch) => {
        if (localName(ch) === 'author' && !author) {
          author = directChildText($, ch, 'name') || $(ch).text().trim() || null;
        }
      });
      const summary = cleanSummary(directChildText($, el, 'summary') || directChildText($, el, 'content'));
      const categories = [];
      $el.children().each((__, ch) => {
        if (localName(ch) === 'category') {
          const term = ($(ch).attr('term') || $(ch).attr('label') || $(ch).text() || '').trim();
          if (term) categories.push(term);
        }
      });
      entries.push({ title, link, publishedAt, author, summary, categories });
    });
    return { feedTitle, items: entries };
  }

  // RSS 2.0 / RDF
  const channel = root.children().filter((_, el) => localName(el) === 'channel').first();
  const feedTitle = (channel.length ? directChildText($, channel[0], 'title') : '') || feedUrl;
  const itemEls = [];
  if (channel.length) {
    channel.children().each((_, el) => {
      if (localName(el) === 'item') itemEls.push(el);
    });
  }
  if (!itemEls.length) {
    root.children().each((_, el) => {
      if (localName(el) === 'item') itemEls.push(el);
    });
  }

  const items = itemEls.map((el) => {
    const $el = $(el);
    const title = directChildText($, el, 'title');
    const link = directChildText($, el, 'link') || directChildText($, el, 'guid');
    const publishedAt = parseDateIso(directChildText($, el, 'pubdate') || directChildText($, el, 'date') || directChildText($, el, 'published'));
    const author = directChildText($, el, 'creator') || directChildText($, el, 'author') || null;
    const summary = cleanSummary(directChildText($, el, 'description') || directChildText($, el, 'encoded'));
    const categories = [];
    $el.children().each((_, ch) => {
      if (localName(ch) === 'category') {
        const c = $(ch).text().trim();
        if (c) categories.push(c);
      }
    });
    return { title, link, publishedAt, author, summary, categories };
  });

  return { feedTitle, items };
}

async function fetchFeed(rawUrl, timeoutMs) {
  const res = await safeFetch(rawUrl, { timeoutMs, maxBytes: 2_000_000 });
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 400) {
    throw new Error(`HTTP ${status} fetching feed`);
  }
  const text = (res.text || '').replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('Empty feed body');

  let parsed;
  if (text.startsWith('{')) {
    parsed = parseJsonFeed(text, res.finalUrl);
  } else {
    parsed = parseXmlFeed(text, res.finalUrl);
  }
  return { finalUrl: res.finalUrl, feedTitle: parsed.feedTitle, items: parsed.items };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const feedUrls = Array.isArray(input.feedUrls) ? input.feedUrls.filter((u) => typeof u === 'string' && u.trim()) : [];
const includeKeywords = (Array.isArray(input.includeKeywords) ? input.includeKeywords : []).map((k) => String(k).trim().toLowerCase()).filter(Boolean);
const excludeKeywords = (Array.isArray(input.excludeKeywords) ? input.excludeKeywords : []).map((k) => String(k).trim().toLowerCase()).filter(Boolean);
const sinceHours = Number(input.sinceHours) > 0 ? Number(input.sinceHours) : 0;
const maxItemsPerFeed = Math.min(Math.max(Number(input.maxItemsPerFeed) || 25, 1), 100);
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 8, 1), 20);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 30000);

if (!feedUrls.length) {
  await Actor.fail('Input "feedUrls" must be a non-empty array of RSS, Atom, or JSON Feed URLs.');
  process.exit(1);
}

const cutoffMs = sinceHours ? Date.now() - sinceHours * 3600 * 1000 : 0;
const seenLinks = new Set();
const feedErrors = [];
let feedsSucceeded = 0;
let totalArticles = 0;
let idx = 0;

async function worker() {
  while (idx < feedUrls.length) {
    const cur = feedUrls[idx++];
    try {
      const feed = await fetchFeed(cur, timeoutMs);
      feedsSucceeded++;
      let pushedForFeed = 0;
      for (const it of feed.items) {
        if (pushedForFeed >= maxItemsPerFeed) break;
        let absLink = it.link;
        try {
          if (absLink) absLink = new URL(absLink, feed.finalUrl).toString();
        } catch {
          // keep original link string
        }
        const dedupeKey = absLink || `${feed.finalUrl}::${it.title}`;
        if (!dedupeKey || seenLinks.has(dedupeKey)) continue;

        if (cutoffMs && it.publishedAt) {
          const ts = Date.parse(it.publishedAt);
          if (Number.isFinite(ts) && ts < cutoffMs) continue;
        }

        const haystack = `${it.title} ${it.summary} ${it.categories.join(' ')}`.toLowerCase();
        if (includeKeywords.length && !includeKeywords.some((k) => haystack.includes(k))) continue;
        if (excludeKeywords.length && excludeKeywords.some((k) => haystack.includes(k))) continue;

        seenLinks.add(dedupeKey);
        pushedForFeed++;
        totalArticles++;
        await Actor.pushData({
          ok: true,
          feedUrl: feed.finalUrl,
          feedTitle: feed.feedTitle,
          title: it.title,
          link: absLink,
          publishedAt: it.publishedAt,
          author: it.author,
          summary: it.summary,
          categories: it.categories,
        });
      }
      try {
        await Actor.charge({ eventName: 'feed-aggregated', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    } catch (err) {
      feedErrors.push({ feedUrl: cur, error: String(err?.message || err) });
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, feedUrls.length) }, () => worker()));
await Actor.setValue('OUTPUT', {
  feedsRequested: feedUrls.length,
  feedsSucceeded,
  totalArticles,
  feedErrors,
});
await Actor.exit();
