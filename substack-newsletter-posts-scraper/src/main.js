import { Actor } from 'apify';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function normalizeNewsletter(raw) {
  let s = String(raw || '').trim();
  if (!s) return null;
  s = s.replace(/^@/, '');
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return { label: u.hostname.replace(/^www\./, ''), baseUrl: `${u.protocol}//${u.host}` };
    } catch {
      return null;
    }
  }
  s = s.replace(/\/.*$/, '');
  if (s.includes('.')) {
    return { label: s.replace(/^www\./, ''), baseUrl: `https://${s}` };
  }
  return { label: s.toLowerCase(), baseUrl: `https://${s.toLowerCase()}.substack.com` };
}

function decodeXml(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .trim();
}

function tagVal(block, tag) {
  const m = block.match(new RegExp(`<${tag}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeXml(m[1]) : '';
}

async function fetchWithTimeout(url, accept) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: accept },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchArchivePosts(target, maxFetch) {
  const posts = [];
  let cursor = null;
  let offset = 0;
  const pageLimit = Math.min(25, maxFetch);
  let pages = 0;

  while (posts.length < maxFetch && pages < 8) {
    pages += 1;
    const qs = new URLSearchParams({ sort: 'new', limit: String(pageLimit) });
    if (cursor) qs.set('cursor', cursor);
    else if (offset > 0) qs.set('offset', String(offset));

    const url = `${target.baseUrl}/api/v1/archive?${qs.toString()}`;
    const text = await fetchWithTimeout(url, 'application/json');
    const data = JSON.parse(text);
    const batch = Array.isArray(data) ? data : (Array.isArray(data?.posts) ? data.posts : []);
    if (!batch.length) break;

    for (const p of batch) {
      const bylines = Array.isArray(p.publishedBylines) ? p.publishedBylines : [];
      const authorName = bylines.length && bylines[0]?.name ? String(bylines[0].name) : null;
      posts.push({
        source: 'archive_json',
        postId: p.id != null ? String(p.id) : (p.slug || null),
        title: p.title || '',
        subtitle: p.subtitle || p.description || '',
        authorName,
        audience: p.audience || 'everyone',
        wordCount: typeof p.wordcount === 'number' ? p.wordcount : null,
        reactionCount: typeof p.reaction_count === 'number' ? p.reaction_count : null,
        commentCount: typeof p.comment_count === 'number' ? p.comment_count : null,
        postUrl: p.canonical_url || (p.slug ? `${target.baseUrl}/p/${p.slug}` : ''),
        podcastUrl: p.podcast_url || null,
        coverImage: p.cover_image || null,
        publishedAt: p.post_date || null,
      });
    }

    if (!Array.isArray(data) && data?.nextCursor && data.nextCursor !== cursor) {
      cursor = data.nextCursor;
    } else if (Array.isArray(data) && batch.length === pageLimit) {
      offset += batch.length;
    } else {
      break;
    }
  }
  return posts;
}

async function fetchRssFallback(target) {
  const xml = await fetchWithTimeout(`${target.baseUrl}/feed`, 'application/rss+xml, application/xml, text/xml');
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const title = tagVal(b, 'title');
    const postUrl = tagVal(b, 'link');
    const subtitle = tagVal(b, 'description').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
    const authorName = tagVal(b, 'dc:creator') || tagVal(b, 'author') || null;
    const pubDate = tagVal(b, 'pubDate') || null;
    const guid = tagVal(b, 'guid') || postUrl;
    const encM = b.match(/<enclosure[^>]+url="([^"]+)"/i);
    if (!title || !postUrl) continue;
    out.push({
      source: 'rss_fallback',
      postId: guid,
      title,
      subtitle,
      authorName,
      audience: 'everyone',
      wordCount: null,
      reactionCount: null,
      commentCount: null,
      postUrl,
      podcastUrl: encM && /\.(mp3|m4a|wav)/i.test(encM[1]) ? decodeXml(encM[1]) : null,
      coverImage: encM && !/\.(mp3|m4a|wav)/i.test(encM[1]) ? decodeXml(encM[1]) : null,
      publishedAt: (() => { if (!pubDate) return null; const d = new Date(pubDate); return Number.isNaN(d.getTime()) ? null : d.toISOString(); })(),
    });
  }
  return out;
}

await Actor.init();

const input = (await Actor.getInput()) || {};
const rawNewsletters = Array.isArray(input.newsletters) && input.newsletters.length
  ? input.newsletters
  : ['pragmaticengineer', 'lennysnewsletter.com'];
const keywords = Array.isArray(input.keywords)
  ? input.keywords.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean)
  : [];
const freeOnly = Boolean(input.freeOnly);
const maxPostsPerNewsletter = Math.max(1, Math.min(Number(input.maxPostsPerNewsletter) || 20, 100));

const seenUrls = new Set();
let totalPushed = 0;

for (const rawTarget of rawNewsletters) {
  const target = normalizeNewsletter(rawTarget);
  if (!target) continue;

  let items = [];
  const fetchBudget = keywords.length || freeOnly ? Math.min(maxPostsPerNewsletter * 3, 150) : maxPostsPerNewsletter;
  try {
    items = await fetchArchivePosts(target, fetchBudget);
  } catch (archiveErr) {
    console.warn(`Archive API failed for ${target.baseUrl} (${archiveErr.message}), trying /feed RSS fallback...`);
    try {
      items = await fetchRssFallback(target);
    } catch (rssErr) {
      console.warn(`RSS fallback also failed for ${target.baseUrl}: ${rssErr.message}`);
      continue;
    }
  }

  let pushedForNewsletter = 0;
  for (const item of items) {
    if (pushedForNewsletter >= maxPostsPerNewsletter) break;
    if (!item.postUrl || seenUrls.has(item.postUrl)) continue;
    if (freeOnly && item.audience && item.audience !== 'everyone') continue;
    if (keywords.length) {
      const hay = `${item.title} ${item.subtitle}`.toLowerCase();
      if (!keywords.some((kw) => hay.includes(kw))) continue;
    }
    seenUrls.add(item.postUrl);
    await Actor.pushData({
      ok: true,
      newsletter: target.label,
      ...item,
      fetchedAt: new Date().toISOString(),
    });
    pushedForNewsletter += 1;
    totalPushed += 1;
    try {
      await Actor.charge({ eventName: 'post-scraped', count: 1 });
    } catch (_e) {}
  }
  console.log(`Newsletter ${target.label}: pushed ${pushedForNewsletter} posts.`);
}

console.log(`Extracted ${totalPushed} total Substack posts.`);
await Actor.exit();
