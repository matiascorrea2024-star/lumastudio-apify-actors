import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch } from './safe_net.js';

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,12}/gi;
const JUNK_EMAIL_RE = /^(?:noreply|no-reply|donotreply|mailer-daemon)@|@(?:youtube\.com|google\.com|example\.com|gstatic\.com)$|\.(?:png|jpe?g|gif|webp|svg|avif|ico|css|js)$/i;

function localName(el) {
  const n = (el?.name || '').toLowerCase();
  const i = n.indexOf(':');
  return i >= 0 ? n.slice(i + 1) : n;
}

async function resolveChannelId(raw, timeoutMs) {
  const s = String(raw || '').trim();
  const direct = s.match(/^(UC[A-Za-z0-9_-]{20,})$/) || s.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,})/i);
  if (direct) return { channelId: direct[1], pageMeta: null };

  let targetUrl;
  if (/^https?:\/\//i.test(s)) {
    const u = new URL(s);
    const h = u.hostname.toLowerCase();
    if (h !== 'youtube.com' && !h.endsWith('.youtube.com') && h !== 'youtu.be') {
      throw new Error(`URL must belong to youtube.com or youtu.be: ${s}`);
    }
    targetUrl = u.toString();
  } else {
    targetUrl = s.startsWith('@') ? `https://www.youtube.com/${s}` : `https://www.youtube.com/@${s}`;
  }

  const res = await safeFetch(targetUrl, {
    timeoutMs,
    maxBytes: 2_000_000,
    headers: { Cookie: 'CONSENT=YES+cb.20230531-04-p0.en+FX+908', 'Accept-Language': 'en-US,en;q=0.9' },
  });
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 300) throw new Error(`HTTP ${status} resolving YouTube channel ${targetUrl}`);
  const html = res.text || '';
  const m = html.match(/"channelId"\s*:\s*"(UC[A-Za-z0-9_-]{20,})"/) || html.match(/\/channel\/(UC[A-Za-z0-9_-]{20,})/);
  if (!m) throw new Error(`Could not resolve UC... channelId from ${targetUrl}`);
  const $h = cheerio.load(html);
  let desc = '';
  $h('meta').each((_, el) => {
    if (!desc && ($h(el).attr('name') || '').trim().toLowerCase() === 'description') {
      desc = ($h(el).attr('content') || '').trim();
    }
  });
  return { channelId: m[1], pageMeta: { description: desc } };
}

async function extractChannel(raw, maxVideos, timeoutMs) {
  const { channelId, pageMeta } = await resolveChannelId(raw, timeoutMs);
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  const res = await safeFetch(feedUrl, { timeoutMs, maxBytes: 1_500_000 });
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 400) throw new Error(`YouTube RSS HTTP ${status} for ${channelId}`);

  const $ = cheerio.load(res.text || '', { xmlMode: true });
  const root = $.root().children().filter((_, el) => el.type === 'tag').first();
  if (localName(root[0]) !== 'feed') throw new Error(`Non-Atom response from YouTube feed for ${channelId}`);

  const channelName = root.children().filter((_, el) => localName(el) === 'title').first().text().trim() || channelId;
  const videos = [];
  const emails = new Set();
  const addEmails = (txt) => {
    for (const m of String(txt || '').match(EMAIL_RE) || []) {
      const e = m.toLowerCase();
      if (!JUNK_EMAIL_RE.test(e)) emails.add(e);
    }
  };
  if (pageMeta?.description) addEmails(pageMeta.description);

  root.children().each((_, el) => {
    if (localName(el) !== 'entry' || videos.length >= maxVideos) return;
    const $el = $(el);
    const getChild = (name) => {
      let val = '';
      $el.children().each((__, c) => { if (!val && localName(c) === name) val = $(c).text().trim(); });
      return val;
    };
    const videoId = getChild('videoid');
    const title = getChild('title');
    const publishedAt = getChild('published') || null;
    const updatedAt = getChild('updated') || null;
    const linkEl = $el.children().filter((__, c) => localName(c) === 'link').first();
    const link = linkEl.attr('href') || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : null);

    let description = '';
    let views = null;
    let thumbnail = null;
    $el.find('*').each((__, n) => {
      const ln = localName(n);
      if (ln === 'description' && !description) description = $(n).text().trim();
      if (ln === 'statistics' && views === null) {
        const v = Number($(n).attr('views'));
        if (Number.isFinite(v)) views = v;
      }
      if (ln === 'thumbnail' && !thumbnail) thumbnail = $(n).attr('url') || null;
    });
    addEmails(description);
    videos.push({
      videoId,
      title,
      url: link,
      publishedAt,
      updatedAt,
      views,
      thumbnail,
      descriptionSnippet: description.replace(/\s+/g, ' ').slice(0, 300),
    });
  });

  const viewNums = videos.map((v) => v.views).filter((n) => typeof n === 'number');
  const avgRecentViews = viewNums.length ? Math.round(viewNums.reduce((a, b) => a + b, 0) / viewNums.length) : null;

  return {
    ok: true,
    input: raw,
    channelId,
    channelName,
    channelUrl: `https://www.youtube.com/channel/${channelId}`,
    rssUrl: feedUrl,
    recentVideoCount: videos.length,
    avgRecentViews,
    latestPublishedAt: videos[0]?.publishedAt || null,
    contactEmailsFound: [...emails].slice(0, 10),
    videos,
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const channels = Array.isArray(input.channels) ? input.channels.filter((c) => typeof c === 'string' && c.trim()) : [];
const maxVideos = Math.min(Math.max(Number(input.maxVideos) || 10, 1), 15);
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 5, 1), 12);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 25000);

if (!channels.length) {
  await Actor.fail('Input "channels" must be a non-empty array of YouTube channel IDs (UC...), @handles, or channel URLs.');
  process.exit(1);
}

let total = 0;
let succeeded = 0;
let idx = 0;

async function worker() {
  while (idx < channels.length) {
    const cur = channels[idx++];
    let row;
    try {
      row = await extractChannel(cur, maxVideos, timeoutMs);
    } catch (err) {
      row = {
        ok: false,
        input: cur,
        channelId: null,
        channelName: null,
        recentVideoCount: 0,
        avgRecentViews: null,
        contactEmailsFound: [],
        error: String(err?.message || err),
      };
    }
    total++;
    if (row.ok) succeeded++;
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'channel-extracted', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, channels.length) }, () => worker()));
await Actor.setValue('OUTPUT', { total, succeeded });
await Actor.exit();
