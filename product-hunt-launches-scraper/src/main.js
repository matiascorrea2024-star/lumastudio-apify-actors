import { Actor } from 'apify';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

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

function parseAtomEntries(xml, category) {
  const out = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)) {
    const b = m[1];
    const entryId = tagVal(b, 'id');
    const title = tagVal(b, 'title');
    const linkM = b.match(/<link[^>]+href="([^"]+)"/i);
    const productHuntUrl = linkM ? decodeXml(linkM[1]) : '';
    const authorBlock = tagVal(b, 'author');
    const makerName = tagVal(authorBlock, 'name') || null;
    const publishedAt = tagVal(b, 'published') || null;
    const updatedAt = tagVal(b, 'updated') || null;
    const rawContent = tagVal(b, 'content');
    const firstP = rawContent.match(/<p>([\s\S]*?)<\/p>/i);
    const tagline = (firstP ? firstP[1] : rawContent).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!title || !productHuntUrl) continue;
    out.push({ entryId, category: category || 'frontpage', title, tagline, makerName, productHuntUrl, publishedAt, updatedAt });
  }
  return out;
}

await Actor.init();

const input = (await Actor.getInput()) || {};
const categories = Array.isArray(input.categories) ? input.categories.map((c) => String(c || '').trim().toLowerCase()).filter(Boolean) : [];
const keywords = Array.isArray(input.keywords) ? input.keywords.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean) : [];
const maxLaunches = Math.max(1, Math.min(Number(input.maxLaunches) || 30, 100));

const feedTargets = categories.length
  ? categories.map((cat) => ({ cat, url: `https://www.producthunt.com/feed?category=${encodeURIComponent(cat)}` }))
  : [{ cat: 'frontpage', url: 'https://www.producthunt.com/feed' }];

const seen = new Set();
let totalPushed = 0;

for (const tgt of feedTargets) {
  if (totalPushed >= maxLaunches) break;
  let xml = '';
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const res = await fetch(tgt.url, { headers: { 'User-Agent': UA, Accept: 'application/atom+xml, application/xml, text/xml' }, signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    xml = await res.text();
  } catch (err) {
    console.warn(`Feed ${tgt.url} failed: ${err.message}`);
    continue;
  }

  for (const item of parseAtomEntries(xml, tgt.cat)) {
    if (totalPushed >= maxLaunches) break;
    if (seen.has(item.productHuntUrl)) continue;
    if (keywords.length) {
      const hay = `${item.title} ${item.tagline}`.toLowerCase();
      if (!keywords.some((kw) => hay.includes(kw))) continue;
    }
    seen.add(item.productHuntUrl);
    await Actor.pushData({ ok: true, ...item, fetchedAt: new Date().toISOString() });
    totalPushed += 1;
    try {
      await Actor.charge({ eventName: 'launch-scraped', count: 1 });
    } catch (_e) {}
  }
}

console.log(`Extracted ${totalPushed} Product Hunt launches.`);
await Actor.exit();
