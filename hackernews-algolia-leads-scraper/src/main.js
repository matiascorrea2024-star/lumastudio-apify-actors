import { Actor } from 'apify';

const UA = 'LumaStudioHNScraper/1.0';
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_RE = /https?:\/\/[^\s<>"')]+/g;

function cleanText(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x2F;/gi, '/')
    .replace(/&#x27;/gi, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

await Actor.init();

const input = (await Actor.getInput()) || {};
const queries = Array.isArray(input.queries) && input.queries.length
  ? input.queries.map((q) => String(q || '').trim()).filter(Boolean)
  : ['shopify'];
const allowedTypes = new Set(['story', 'comment', 'show_hn', 'ask_hn']);
const contentType = allowedTypes.has(String(input.contentType || 'story')) ? String(input.contentType || 'story') : 'story';
const maxPerQuery = Math.max(1, Math.min(Number(input.maxItemsPerQuery) || 30, 100));
const extractContact = input.extractEmailsAndUrls !== false;

let totalPushed = 0;

for (const query of queries) {
  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=${encodeURIComponent(contentType)}&hitsPerPage=${maxPerQuery}`;
  let hits = [];
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    hits = Array.isArray(data?.hits) ? data.hits : [];
  } catch (err) {
    console.warn(`Query "${query}" failed: ${err.message}`);
    continue;
  }

  for (const h of hits.slice(0, maxPerQuery)) {
    const rawBody = h.comment_text || h.story_text || '';
    const text = cleanText(rawBody);
    const emailsFound = extractContact ? [...new Set((text.match(EMAIL_RE) || []).map((e) => e.toLowerCase()))] : [];
    const urlsFound = extractContact ? [...new Set(text.match(URL_RE) || [])].slice(0, 10) : [];

    await Actor.pushData({
      ok: true,
      query,
      objectID: String(h.objectID || ''),
      contentType,
      title: String(h.title || h.story_title || '').trim(),
      author: String(h.author || ''),
      points: typeof h.points === 'number' ? h.points : null,
      numComments: typeof h.num_comments === 'number' ? h.num_comments : null,
      storyUrl: h.url || h.story_url || null,
      hnUrl: `https://news.ycombinator.com/item?id=${h.objectID}`,
      textSnippet: text.slice(0, 800),
      emailsFound,
      urlsFound,
      createdAt: h.created_at || null,
      fetchedAt: new Date().toISOString(),
    });
    totalPushed += 1;
    try {
      await Actor.charge({ eventName: 'item-extracted', count: 1 });
    } catch (_e) {}
  }
}

console.log(`Extracted ${totalPushed} Hacker News items across ${queries.length} query/queries.`);
await Actor.exit();
