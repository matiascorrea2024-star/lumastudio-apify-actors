// Pure helpers for YouTube transcript extraction (no I/O).

export const LANG_CODES = ['en', 'pt', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ru', 'ar', 'hi', 'nl', 'pl', 'tr', 'vi', 'id', 'th', 'sv', 'da', 'no', 'fi', 'cs', 'hu', 'ro', 'uk', 'el', 'he', 'fa', 'bn', 'ta', 'te', 'mr', 'ur', 'gu', 'kn', 'ml', 'pa', 'sr', 'hr', 'bg', 'sk', 'lt', 'lv', 'et', 'sl', 'ca', 'af', 'sq', 'am', 'hy', 'az', 'eu', 'be', 'bs', 'my', 'ceb', 'zh-Hans', 'zh-Hant', 'co', 'eo', 'fil', 'fy', 'gl', 'ka', 'ht', 'ha', 'haw', 'hmn', 'is', 'ig', 'ga', 'jv', 'kk', 'km', 'rw', 'ku', 'ky', 'lo', 'la', 'lb', 'mk', 'mg', 'ms', 'mt', 'mi', 'mn', 'ne', 'ny', 'or', 'ps', 'sm', 'gd', 'sn', 'sd', 'si', 'so', 'st', 'su', 'sw', 'tg', 'tt', 'tk', 'ug', 'uz', 'cy', 'xh', 'yi', 'yo', 'zu'];

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Extract an 11-char video id from a URL or bare id. Returns null if none. */
export function extractVideoId(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (ID_RE.test(s)) return s;
    let u;
    try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
    const host = u.hostname.replace(/^(www\.|m\.|music\.)/, '');
    if (host === 'youtu.be') {
        const id = u.pathname.split('/')[1];
        return ID_RE.test(id || '') ? id : null;
    }
    if (!/(^|\.)youtube(-nocookie)?\.com$/.test(host)) return null;
    const v = u.searchParams.get('v');
    if (v && ID_RE.test(v)) return v;
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v|e)\/([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
}

/** Classify a channel / playlist URL. Returns {type, value} or null. */
export function classifyListUrl(raw) {
    const s = String(raw || '').trim();
    let u;
    try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
    const host = u.hostname.replace(/^(www\.|m\.)/, '');
    if (!/(^|\.)youtube\.com$/.test(host)) return null;
    const list = u.searchParams.get('list');
    if (list && /^[A-Za-z0-9_-]{10,}$/.test(list) && !u.searchParams.get('v')) return { type: 'playlist', value: list };
    let m = u.pathname.match(/^\/channel\/(UC[A-Za-z0-9_-]{22})/);
    if (m) return { type: 'channel', value: m[1] };
    m = u.pathname.match(/^\/(@[^/?#]+)/);
    if (m) return { type: 'handle', value: decodeURIComponent(m[1]) };
    m = u.pathname.match(/^\/(?:c|user)\/([^/?#]+)/);
    if (m) return { type: 'handle', value: `${u.pathname.split('/')[1]}/${m[1]}` };
    return null;
}

export function decodeEntities(s) {
    return String(s)
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeCp(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_, d) => safeCp(parseInt(d, 10)))
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&');
}

function safeCp(n) {
    try { return String.fromCodePoint(n); } catch { return ''; }
}

const clean = (t) => decodeEntities(t.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/** Parse YouTube timedtext XML (format 3 or legacy) into [{startMs, durMs, text}]. */
export function parseTimedText(xml) {
    const out = [];
    const src = String(xml || '');
    if (/<timedtext[^>]*format="3"/.test(src) || /<p\s+t="/.test(src)) {
        const re = /<p\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/p>)/g;
        let m;
        while ((m = re.exec(src))) {
            const attrs = m[1];
            const body = m[2] || '';
            const t = Number((attrs.match(/\bt="(\d+)"/) || [])[1]);
            const d = Number((attrs.match(/\bd="(\d+)"/) || [])[1] || 0);
            if (!Number.isFinite(t)) continue;
            let text;
            if (/<s[\s>]/.test(body)) {
                text = '';
                const sre = /<s\b[^>]*>([\s\S]*?)<\/s>/g;
                let sm;
                while ((sm = sre.exec(body))) text += sm[1];
                text = clean(text);
            } else {
                text = clean(body);
            }
            if (!text) continue;
            out.push({ startMs: t, durMs: d, text });
        }
        return out;
    }
    const re = /<text\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/text>)/g;
    let m;
    while ((m = re.exec(src))) {
        const start = parseFloat((m[1].match(/\bstart="([\d.]+)"/) || [])[1]);
        const dur = parseFloat((m[1].match(/\bdur="([\d.]+)"/) || [])[1] || 0);
        const text = clean(decodeEntities(m[2] || ''));
        if (!Number.isFinite(start) || !text) continue;
        out.push({ startMs: Math.round(start * 1000), durMs: Math.round(dur * 1000), text });
    }
    return out;
}

export const toLeaderSegments = (segs) => segs.map((s) => ({
    start: (s.startMs / 1000).toFixed(3),
    dur: (s.durMs / 1000).toFixed(3),
    text: s.text,
}));

function ts(ms, sep) {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const r = Math.floor(ms % 1000);
    const p = (n, w = 2) => String(n).padStart(w, '0');
    return `${p(h)}:${p(m)}:${p(s)}${sep}${p(r, 3)}`;
}

function endOf(segs, i) {
    const s = segs[i];
    let end = s.startMs + (s.durMs || 2000);
    const next = segs[i + 1];
    if (next && next.startMs > s.startMs && next.startMs < end) end = next.startMs;
    return Math.max(end, s.startMs + 1);
}

export function toSrt(segs) {
    return segs.map((s, i) => `${i + 1}\n${ts(s.startMs, ',')} --> ${ts(endOf(segs, i), ',')}\n${s.text}\n`).join('\n');
}

export function toVtt(segs) {
    return `WEBVTT\n\n${segs.map((s, i) => `${ts(s.startMs, '.')} --> ${ts(endOf(segs, i), '.')}\n${s.text}\n`).join('\n')}`;
}

export const toFullText = (segs) => segs.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();

const ALIASES = { he: ['iw'], iw: ['he'], jv: ['jw'], jw: ['jv'], fil: ['tl'], tl: ['fil'], 'zh-Hans': ['zh-CN', 'zh', 'zh-SG'], 'zh-Hant': ['zh-TW', 'zh-HK'], zh: ['zh-Hans', 'zh-CN', 'zh-TW', 'zh-Hant', 'zh-HK'], no: ['nb', 'nn'], nb: ['no'] };

const base = (c) => String(c || '').toLowerCase().split(/[-_]/)[0];

function candidatesFor(code) {
    const c = String(code || 'en');
    return [c, ...(ALIASES[c] || [])].map((x) => x.toLowerCase());
}

function rank(tracks, preferManual) {
    return [...tracks].sort((a, b) => {
        const am = a.kind === 'asr' ? 1 : 0;
        const bm = b.kind === 'asr' ? 1 : 0;
        return preferManual ? am - bm : bm - am;
    });
}

/**
 * Pick a caption track.
 * Returns {track, translateTo|null, matched: 'exact'|'prefix'|'translate'|'fallback'} or null.
 */
export function selectTrack(tracks, target, { preferManual = true, allowTranslation = true, fallbackToAnyLanguage = true, defaultIndex = 0 } = {}) {
    if (!Array.isArray(tracks) || !tracks.length) return null;
    const cands = candidatesFor(target);
    const exact = rank(tracks.filter((t) => cands.includes(String(t.languageCode).toLowerCase())), preferManual);
    if (exact.length) return { track: exact[0], translateTo: null, matched: 'exact' };
    const candBases = new Set(cands.map(base));
    const prefix = rank(tracks.filter((t) => candBases.has(base(t.languageCode))), preferManual);
    if (prefix.length) return { track: prefix[0], translateTo: null, matched: 'prefix' };
    const def = tracks[defaultIndex] || tracks[0];
    if (allowTranslation) {
        const src = rank(tracks.filter((t) => t.isTranslatable !== false), true);
        // Prefer the default track (original language) as source if translatable.
        const source = (def.isTranslatable !== false ? def : src[0]);
        if (source) return { track: source, translateTo: target, matched: 'translate', fallback: def };
    }
    if (fallbackToAnyLanguage) return { track: def, translateTo: null, matched: 'fallback' };
    return null;
}

export function trackName(t) {
    return t?.name?.runs?.map((r) => r.text).join('') || t?.name?.simpleText || '';
}

let DN;
export function languageName(code) {
    try {
        DN = DN || new Intl.DisplayNames(['en'], { type: 'language' });
        return DN.of(code) || code;
    } catch { return code; }
}
