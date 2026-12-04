import { Actor } from 'apify';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function decodeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .trim();
}

function stripTags(html) {
  return decodeEntities(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? m[1] : '';
}

function parseRssItems(xml) {
  const items = [];
  const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const b = m[1];
    const rawTitle = decodeEntities(extractTag(b, 'title'));
    const link = decodeEntities(extractTag(b, 'link'));
    const pubDateRaw = decodeEntities(extractTag(b, 'pubDate'));
    const srcMatch = b.match(/<source(?:\s+url="([^"]*)")?[^>]*>([\s\S]*?)<\/source>/i);
    const publisherUrl = srcMatch && srcMatch[1] ? decodeEntities(srcMatch[1]) : null;
    const publisher = srcMatch && srcMatch[2] ? decodeEntities(srcMatch[2]) : null;
    const desc = stripTags(extractTag(b, 'description'));
    const d = pubDateRaw ? new Date(pubDateRaw) : null;
    const publishedAt = d && !Number.isNaN(d.getTime()) ? d.toISOString() : pubDateRaw || null;
    // Strip trailing " - Publisher" from title if identical to publisher
    let title = rawTitle;
    if (publisher && title.endsWith(` - ${publisher}`)) {
      title = title.slice(0, -(publisher.length + 3)).trim();
    }
    if (!title || !link) continue;
    items.push({ title, publisher, publisherUrl, publishedAt, googleNewsUrl: link, snippet: desc.slice(0, 400) });
  }
  return items;
}

await Actor.init();

const input = (await Actor.getInput()) || {};
const queries = Array.isArray(input.queries) && input.queries.length
  ? input.queries.map((q) => String(q || '').trim()).filter(Boolean)
  : ['artificial intelligence'];
const timeRange = ['1h', '1d', '7d', '30d', 'all'].includes(String(input.timeRange || '7d')) ? String(input.timeRange || '7d') : '7d';
const country = String(input.country || 'US').trim().toUpperCase().slice(0, 2) || 'US';
const language = String(input.language || 'en').trim().toLowerCase().slice(0, 2) || 'en';
const maxPerQuery = Math.max(1, Math.min(Number(input.maxArticlesPerQuery) || 25, 100));

const hl = `${language}-${country}`;
const ceid = `${country}:${language}`;
let totalPushed = 0;

for (const query of queries) {
  const fullQ = timeRange !== 'all' && !/\bwhen:/i.test(query) ? `${query} when:${timeRange}` : query;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(fullQ)}&hl=${encodeURIComponent(hl)}&gl=${encodeURIComponent(country)}&ceid=${encodeURIComponent(ceid)}`;
  let xml = '';
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml' }, signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    xml = await res.text();
  } catch (err) {
    console.warn(`Query "${query}" failed: ${err.message}`);
    continue;
  }

  const parsed = parseRssItems(xml).slice(0, maxPerQuery);
  for (const art of parsed) {
    await Actor.pushData({
      ok: true,
      query,
      ...art,
      country,
      language,
      timeRange,
      fetchedAt: new Date().toISOString(),
    });
    totalPushed += 1;
    try {
      await Actor.charge({ eventName: 'article-scraped', count: 1 });
    } catch (_e) {}
  }
}

console.log(`Extracted ${totalPushed} Google News articles across ${queries.length} query/queries.`);
await Actor.exit();
