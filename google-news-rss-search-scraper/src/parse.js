// Pure parsing helpers for Google News public RSS feeds (no network).

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decodeEntities(s) {
    if (s == null) return '';
    return String(s)
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
        .replace(/&([a-z]+|#39);/gi, (m, n) => (n.toLowerCase() in NAMED ? NAMED[n.toLowerCase()] : m));
}

function safeChar(code) {
    try { return String.fromCodePoint(code); } catch { return ''; }
}

const stripTags = (s) => decodeEntities(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function tag(block, name) {
    const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
    return m ? m[1] : null;
}

function attr(block, name, attribute) {
    const m = block.match(new RegExp(`<${name}\\s[^>]*${attribute}="([^"]*)"`, 'i'));
    return m ? decodeEntities(m[1]) : null;
}

export function domainOf(url) {
    if (!url) return null;
    try { return new URL(url).hostname.replace(/^www\./i, '').toLowerCase(); } catch { return null; }
}

// Splits "Headline - Publisher" into its parts when the suffix matches the source name.
export function splitTitle(rawTitle, sourceName) {
    const title = decodeEntities(rawTitle || '').trim();
    if (sourceName) {
        const suffix = ` - ${sourceName}`;
        if (title.endsWith(suffix)) return title.slice(0, -suffix.length).trim();
    }
    return title;
}

// Parses the <description> HTML. Two shapes exist:
//  (a) <ol><li><a href=..>T</a>&nbsp;&nbsp;<font>Src</font></li>...</ol>  (first li = article, rest = related)
//  (b) <a href=..>T</a>&nbsp;&nbsp;<font>Src</font>
export function parseDescription(descRaw) {
    const html = decodeEntities(descRaw || '');
    const out = { main: null, related: [], snippet: '' };
    const pieces = [];
    const liRe = /<li>([\s\S]*?)<\/li>/gi;
    let m;
    let hasLi = false;
    while ((m = liRe.exec(html))) { hasLi = true; pieces.push(m[1]); }
    if (!hasLi) pieces.push(html);
    const parsed = pieces.map((p) => {
        const a = p.match(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
        const f = p.match(/<font[^>]*>([\s\S]*?)<\/font>/i);
        return {
            title: a ? stripTags(a[2]) : null,
            source: f ? stripTags(f[1]) : null,
            googleNewsUrl: a ? decodeEntities(a[1]) : null,
        };
    }).filter((x) => x.title || x.googleNewsUrl);
    out.main = parsed[0] || null;
    out.related = parsed.slice(1);
    out.snippet = stripTags(html).slice(0, 400);
    return out;
}

export function toIso(pubDate) {
    if (!pubDate) return null;
    const t = Date.parse(decodeEntities(pubDate).trim());
    return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

// Returns { channelTitle, items: [...] }
export function parseRss(xml) {
    const text = String(xml || '');
    const channelHead = text.split('<item>')[0];
    const channelTitle = decodeEntities(tag(channelHead, 'title') || '').trim() || null;
    const items = [];
    const re = /<item>([\s\S]*?)<\/item>/gi;
    let m;
    let position = 0;
    while ((m = re.exec(text))) {
        const b = m[1];
        position += 1;
        const sourceName = decodeEntities(tag(b, 'source') || '').trim() || null;
        const sourceUrl = attr(b, 'source', 'url');
        const desc = parseDescription(tag(b, 'description'));
        const link = decodeEntities(tag(b, 'link') || '').trim() || null;
        const guid = decodeEntities(tag(b, 'guid') || '').trim() || link;
        const rawTitle = tag(b, 'title');
        const title = splitTitle(rawTitle, sourceName) || desc.main?.title || null;
        const pubDateRaw = decodeEntities(tag(b, 'pubDate') || '').trim() || null;
        items.push({
            position,
            guid,
            title,
            fullTitle: decodeEntities(rawTitle || '').trim() || null,
            source: sourceName || desc.main?.source || null,
            sourceUrl: sourceUrl || null,
            domain: domainOf(sourceUrl),
            googleNewsUrl: link,
            pubDate: pubDateRaw,
            publishedAt: toIso(pubDateRaw),
            snippet: desc.snippet,
            relatedArticles: desc.related,
        });
    }
    return { channelTitle, items };
}
