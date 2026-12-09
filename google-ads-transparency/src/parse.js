// Pure parsing helpers for the Google Ads Transparency Center RPC + preview payloads.
// No network here: everything is unit-testable against saved fixtures.
import { ISO_NUMERIC } from './countries.js';

export const FORMAT_MAP = { 1: 'TEXT', 2: 'IMAGE', 3: 'VIDEO' };
export const FORMAT_CODE = { TEXT: 1, IMAGE: 2, VIDEO: 3 };
export const PLATFORM_CODE = { PLAY: 1, MAPS: 2, SEARCH: 3, SHOPPING: 4, YOUTUBE: 5 };
const NUMERIC_TO_ISO = Object.fromEntries(Object.entries(ISO_NUMERIC).map(([k, v]) => [v, k]));
const PLATFORM_NAME = Object.fromEntries(Object.entries(PLATFORM_CODE).map(([k, v]) => [v, k]));
const toNum = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** EU (DSA) impression block: {2: min, 3: max, 4: firstShown, 5: lastShown, 7: firstShown, 8: [{1: platform, 2: min, 3: max}]} */
function parseImpressions(b) {
    if (!b || typeof b !== 'object') return { impressionsMin: null, impressionsMax: null, platformImpressions: null };
    const max = toNum(b['3']);
    const platformImpressions = Array.isArray(b['8']) ? b['8']
        .map((x) => ({ platform: PLATFORM_NAME[x?.['1']] ?? null, impressionsMin: toNum(x?.['2']) ?? (x?.['3'] != null ? 0 : null), impressionsMax: toNum(x?.['3']) }))
        .filter((x) => x.platform)
        .sort((a, b2) => PLATFORM_CODE[a.platform] - PLATFORM_CODE[b2.platform]) : null;
    return {
        impressionsMin: toNum(b['2']) ?? (max != null ? 0 : null),
        impressionsMax: max,
        platformImpressions: platformImpressions?.length ? platformImpressions : null,
    };
}

const AUDIENCE_KEYS = ['demographicInfo', 'geographicLocations', 'contextualSignals', 'topicsOfInterest', 'customerLists'];

/** Strip the anti-JSON-hijacking prefix and parse. Returns null on garbage. */
export function parseRpc(text) {
    if (text == null) return null;
    let s = String(text).trim();
    if (s.startsWith(")]}'")) s = s.slice(4).trim();
    try { return JSON.parse(s); } catch { return null; }
}

/** {"1":"epochSeconds","2":nanos} -> ISO string (second precision, ends in .000Z). */
export function tsToIso(ts) {
    const sec = Number(ts?.['1'] ?? ts);
    if (!Number.isFinite(sec) || sec <= 0) return null;
    return new Date(Math.floor(sec) * 1000).toISOString();
}

export function tsToSec(ts) {
    const sec = Number(ts?.['1'] ?? ts);
    return Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : null;
}

/** 20261208 -> "2026-12-08" */
export function ymdToIso(n) {
    const s = String(n ?? '');
    if (!/^\d{8}$/.test(s)) return null;
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

/** "2026-12-08" / Date -> 20261208 */
export function isoToYmd(d) {
    const s = d instanceof Date ? d.toISOString() : String(d ?? '');
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? Number(`${m[1]}${m[2]}${m[3]}`) : null;
}

/** Decode JS string escapes (\xHH, \uHHHH, \/, \", \', \n, \t, \\). */
export function decodeJs(s) {
    if (!s) return s;
    return String(s)
        .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
        .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
        .replace(/\\([/"'\\])/g, '$1')
        .replace(/\\n/g, '\n')
        .replace(/\\t/g, '\t');
}

export function decodeEntities(s) {
    if (!s) return s;
    return String(s)
        .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
        .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&nbsp;/g, ' ')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
}

export function stripTags(html) {
    if (html == null) return null;
    const t = decodeEntities(String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
    return t || null;
}

/** Region input ("US", "united states", "UK", "anywhere", "") -> { code, rpcValue } */
let regionNameIndex = null;
export function resolveRegion(input) {
    const raw = String(input ?? '').trim();
    if (!raw || /^(any|anywhere|all|global|worldwide)$/i.test(raw)) return { code: 'ANYWHERE', rpcValue: null };
    const up = raw.toUpperCase();
    const alias = { UK: 'GB', EL: 'GR' };
    const code2 = alias[up] || up;
    if (ISO_NUMERIC[code2] != null) return { code: code2, rpcValue: 2000 + ISO_NUMERIC[code2] };
    if (!regionNameIndex) {
        regionNameIndex = {};
        let dn = null;
        try { dn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch { /* old runtime */ }
        for (const c of Object.keys(ISO_NUMERIC)) {
            let name = null;
            try { name = dn?.of(c); } catch { /* ignore */ }
            if (name) regionNameIndex[name.toLowerCase()] = c;
        }
        Object.assign(regionNameIndex, { usa: 'US', 'united states of america': 'US', 'great britain': 'GB', england: 'GB' });
    }
    const c = regionNameIndex[raw.toLowerCase()];
    if (c) return { code: c, rpcValue: 2000 + ISO_NUMERIC[c] };
    return null;
}

export function regionFromRpc(v) {
    const n = Number(v) - 2000;
    return NUMERIC_TO_ISO[n] || null;
}

export function buildAdUrl(advertiserId, creativeId, regionCode) {
    if (!advertiserId || !creativeId) return null;
    const base = `https://adstransparency.google.com/advertiser/${advertiserId}/creative/${creativeId}`;
    return regionCode && regionCode !== 'ANYWHERE' ? `${base}?region=${regionCode}` : base;
}

export function buildAdvertiserUrl(advertiserId, regionCode) {
    if (!advertiserId) return null;
    const base = `https://adstransparency.google.com/advertiser/${advertiserId}`;
    return regionCode && regionCode !== 'ANYWHERE' ? `${base}?region=${regionCode}` : base;
}

/** SearchSuggestions response -> { advertisers:[...], domains:[...] } */
export function parseSuggestions(json) {
    const out = { advertisers: [], domains: [] };
    for (const e of json?.['1'] || []) {
        if (e?.['1']?.['2']) {
            const a = e['1'];
            const cnt = a['4']?.['2'] || {};
            out.advertisers.push({
                advertiserId: a['2'],
                name: a['1'] ?? null,
                countryCode: a['3'] ?? null,
                approxAdCountLow: cnt['1'] != null ? Number(cnt['1']) : null,
                approxAdCountHigh: cnt['2'] != null ? Number(cnt['2']) : null,
            });
        } else if (e?.['2']?.['1']) {
            out.domains.push(String(e['2']['1']));
        }
    }
    return out;
}

/** <img src="..." height="326" width="364"> -> { imageUrl, width, height } */
export function parseImgTag(html) {
    const s = decodeEntities(String(html ?? ''));
    const src = s.match(/src\s*=\s*"([^"]+)"/i)?.[1] ?? null;
    const h = s.match(/height\s*=\s*"?(\d+)/i)?.[1];
    const w = s.match(/width\s*=\s*"?(\d+)/i)?.[1];
    return { imageUrl: src, width: w ? Number(w) : null, height: h ? Number(h) : null };
}

export function parseUrlParams(url) {
    const out = { googleCustomerId: null, googleCreativeId: null, adGroupId: null };
    if (!url) return out;
    try {
        const u = new URL(url);
        out.googleCustomerId = u.searchParams.get('obfuscatedCustomerId') || null;
        out.googleCreativeId = u.searchParams.get('creativeId') || null;
        out.adGroupId = u.searchParams.get('adGroupId') || null;
    } catch { /* ignore */ }
    return out;
}

/** Creative "3" wrapper (also used for detail variations). */
export function parsePreviewWrapper(p) {
    const res = { kind: null, imageUrl: null, previewUrl: null, width: null, height: null, contentJsUrl: null };
    if (!p || typeof p !== 'object') return res;
    if (p['3']?.['2']) {
        const img = parseImgTag(p['3']['2']);
        Object.assign(res, { kind: 'image', ...img, previewUrl: img.imageUrl });
    } else if (p['1']?.['4']) {
        Object.assign(res, { kind: 'contentjs', contentJsUrl: p['1']['4'], previewUrl: p['1']['4'] });
    } else if (p['2']?.['4']) {
        const url = p['2']['4'];
        if (/content\.js/.test(url)) Object.assign(res, { kind: 'contentjs', contentJsUrl: url, previewUrl: url });
        else Object.assign(res, { kind: 'video', previewUrl: url });
    }
    return res;
}

function previewTypeFor(kind, format) {
    if (kind === 'image') return 'image';
    if (kind === 'video') return 'video';
    if (kind === 'contentjs') return format === 'VIDEO' ? 'video' : 'html';
    return null;
}

/** One item from SearchCreatives -> ad record (leader-compatible keys + extras). */
export function parseCreativeItem(item, regionCode) {
    const advertiserId = item?.['1'] ?? null;
    const creativeId = item?.['2'] ?? null;
    const format = FORMAT_MAP[item?.['4']] ?? null;
    const pv = parsePreviewWrapper(item?.['3']);
    const ids = parseUrlParams(pv.contentJsUrl);
    const firstSec = tsToSec(item?.['6']);
    const lastSec = tsToSec(item?.['7']);
    let shownForDays = item?.['13'] != null ? Number(item['13']) : null;
    if (shownForDays == null && firstSec && lastSec) shownForDays = Math.max(1, Math.ceil((lastSec - firstSec) / 86400));
    const name = item?.['12'] ?? null;
    return {
        creativeId,
        advertiserId,
        advertiserName: name,
        domain: item?.['14'] ?? null,
        format,
        firstShown: tsToIso(item?.['6']),
        lastShown: tsToIso(item?.['7']),
        shownForDays,
        previewType: previewTypeFor(pv.kind, format),
        imageUrl: pv.imageUrl,
        previewUrl: pv.previewUrl,
        width: pv.width,
        height: pv.height,
        googleCreativeId: ids.googleCreativeId,
        googleCustomerId: ids.googleCustomerId,
        adGroupId: ids.adGroupId,
        versionId: null,
        adUrl: buildAdUrl(advertiserId, creativeId, regionCode),
        region: regionCode,
        advertiserCountry: null,
        advertiserLegalName: name,
        youtubeVideoId: null,
        youtubeUrl: null,
        thumbnailUrl: null,
        matchedQuery: null,
        _contentJsUrl: pv.contentJsUrl,
    };
}

/** SearchCreatives envelope -> { items, nextToken, totalLow, totalHigh } */
export function parseCreativesPage(json) {
    return {
        items: Array.isArray(json?.['1']) ? json['1'] : [],
        nextToken: json?.['2'] || null,
        totalLow: json?.['4'] != null ? Number(json['4']) : null,
        totalHigh: json?.['5'] != null ? Number(json['5']) : null,
    };
}

/** GetCreativeById -> detail fields. Unverified keys are left null rather than guessed. */
export function parseCreativeDetail(json) {
    const d = json?.['1'];
    if (!d) return null;
    const format = FORMAT_MAP[d['8']] ?? null;
    const variations = (d['5'] || []).map((v) => {
        const pv = parsePreviewWrapper(v);
        const ids = parseUrlParams(pv.contentJsUrl);
        return {
            type: previewTypeFor(pv.kind, format),
            imageUrl: pv.imageUrl,
            previewUrl: pv.previewUrl,
            width: pv.width,
            height: pv.height,
            googleCreativeId: ids.googleCreativeId,
            adGroupId: ids.adGroupId,
            _contentJsUrl: pv.contentJsUrl,
        };
    });
    const regionsShown = (d['17'] || []).map((r) => ({
        region: regionFromRpc(r?.['1']),
        lastShownDate: ymdToIso(r?.['5']),
        firstShownDate: ymdToIso(r?.['4']),
        firstShownOnOrBefore: ymdToIso(r?.['7'] ?? r?.['4']),
        ...parseImpressions(r),
    })).filter((r) => r.region);
    const agg = d['19'];
    const total = parseImpressions(agg);
    const platforms = total.platformImpressions ? total.platformImpressions.map((x) => x.platform) : null;
    let audienceSelection = null;
    const aud = d['13']?.['4'];
    if (aud && typeof aud === 'object') {
        audienceSelection = {};
        AUDIENCE_KEYS.forEach((k, i) => {
            const v = aud[String(i + 1)];
            if (v && typeof v === 'object') audienceSelection[k] = { included: v['1'] === true, excluded: v['2'] === true };
        });
    }
    return {
        advertiserId: d['1'] ?? null,
        creativeId: d['2'] ?? null,
        format,
        lastShown: tsToIso(d['4']),
        variationCount: variations.length,
        variations,
        regionsShown,
        impressionsMin: total.impressionsMin,
        impressionsMax: total.impressionsMax,
        platformImpressions: total.platformImpressions,
        platforms,
        audienceSelection,
        firstShownOnOrBefore: ymdToIso(agg?.['7'] ?? agg?.['4']),
        legalName: d['22']?.['1'] ?? null,
    };
}

/**
 * Parse a displayads-formats content.js preview payload.
 * Returns render status, size, image/YouTube info and (best-effort) text-ad lines.
 */
export function parseContentJs(js, format) {
    const out = {
        renderFailed: false,
        conditionNames: [],
        width: null,
        height: null,
        creativeType: null,
        imageUrl: null,
        youtubeVideoId: null,
        youtubeUrl: null,
        thumbnailUrl: null,
        videoUrl: null,
        text: null,
    };
    if (!js) { out.renderFailed = true; return out; }
    const s = String(js);

    // Final callback JSON: last invokeResponseCallback( ..., {json}, false);
    const cbIdx = s.lastIndexOf('previewservice.invokeResponseCallback(');
    if (cbIdx >= 0) {
        const start = s.indexOf('{', cbIdx);
        const end = s.indexOf(', false);', start);
        if (start >= 0 && end > start) {
            try {
                const meta = JSON.parse(s.slice(start, end));
                out.conditionNames = meta.conditionNames || [];
                const pm = (meta.previewMetadata || [])[0];
                if (pm) {
                    out.width = pm.width ?? null;
                    out.height = pm.height ?? null;
                    out.creativeType = pm.creativeType ?? null;
                } else {
                    out.renderFailed = true;
                }
                if (out.conditionNames.includes('UNABLE_TO_RENDER_PREVIEW')) out.renderFailed = true;
            } catch { /* keep going with regexes */ }
        }
    }

    const img = s.match(/insertPreviewImageContent\(\s*'[^']*'\s*,\s*'[^']*'\s*,\s*'([^']+)'\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (img) {
        out.imageUrl = decodeJs(img[1]);
        out.width = out.width ?? Number(img[2]);
        out.height = out.height ?? Number(img[3]);
    }

    const dec = decodeJs(s);
    const yt = dec.match(/ytimg\.com\/vi\/([A-Za-z0-9_-]{11})/)
        || dec.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})/)
        || dec.match(/youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})/)
        || dec.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
    if (yt) {
        out.youtubeVideoId = yt[1];
        out.youtubeUrl = `https://www.youtube.com/watch?v=${yt[1]}`;
        out.thumbnailUrl = `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
    }

    if (s.includes('CDATA[') && s.includes('googlevideo.com')) {
        for (const part of s.split('CDATA[')) {
            if (!part.includes('googlevideo.com')) continue;
            const raw = part.split(']')[0];
            const url = decodeJs(decodeJs(raw)).trim();
            if (/^https?:\/\/[^\s"']*googlevideo\.com/.test(url)) { out.videoUrl = url; break; }
        }
    }

    if (format === 'TEXT') out.text = parseTextAd(dec);
    return out;
}

/** Best-effort text ad extraction from decoded preview HTML. */
export function parseTextAd(decoded) {
    const html = String(decoded ?? '');
    if (!/aria-level="3"|data-highlight-id-inside/.test(html)) return null;
    const pick = (re) => {
        const m = html.match(re);
        return m ? stripTags(m[1]) : null;
    };
    const headlineRaw = pick(/<div[^>]*aria-level="3"[^>]*>([\s\S]*?)<\/div>/i);
    const description = pick(/<div[^>]*data-highlight-id-inside="36"[^>]*>([\s\S]*?)<\/div>/i);
    const displayUrl = pick(/<[^>]*(?:class="[^"]*(?:display-?url|visurl|url)[^"]*"|data-highlight-id-inside="(?:2|3|33)")[^>]*>([\s\S]*?)<\/(?:div|span|cite)>/i);
    const business = pick(/<[^>]*(?:class="[^"]*(?:business|advertiser|name)[^"]*"|data-highlight-id-inside="(?:1|31)")[^>]*>([\s\S]*?)<\/(?:div|span)>/i);
    const dynamic = /dynamically generated/i.test(headlineRaw || '') || /dynamically generated/i.test(html.slice(0, 200000));
    const headline = dynamic && /dynamically generated/i.test(headlineRaw || '') ? null : headlineRaw;
    if (!headline && !description && !dynamic) return null;
    const kind = /maps\.google|get directions|directions|local services/i.test(html) && !description ? 'local' : 'search';
    return {
        adTextKind: kind,
        adHeadline: headline,
        adHeadlineDynamic: dynamic,
        adDescription: description,
        adDisplayUrl: displayUrl,
        adBusinessName: business,
        adTextLines: [headline, description, business, displayUrl].filter(Boolean),
    };
}

/** Is a free-text query a website/domain rather than a brand name? */
export function looksLikeDomain(q) {
    const s = String(q ?? '').trim();
    if (!s || /\s/.test(s)) return false;
    return /^https?:\/\//i.test(s) || /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/.*)?$/i.test(s);
}

export function normalizeDomain(q) {
    let s = String(q ?? '').trim().toLowerCase();
    try {
        if (/^https?:\/\//.test(s)) s = new URL(s).hostname;
    } catch { /* ignore */ }
    s = s.replace(/^www\./, '').replace(/\/.*$/, '');
    return s || null;
}

/** Parse an adstransparency.google.com URL into a target. */
export function parseTransparencyUrl(url) {
    let u;
    try { u = new URL(String(url).trim()); } catch { return null; }
    if (!/adstransparency\.google\.com$/i.test(u.hostname)) {
        const d = normalizeDomain(u.hostname);
        return d ? { type: 'domain', value: d } : null;
    }
    const region = u.searchParams.get('region') || null;
    const cr = u.pathname.match(/\/advertiser\/(AR\d+)\/creative\/(CR\d+)/);
    if (cr) return { type: 'creative', advertiserId: cr[1], creativeId: cr[2], region };
    const ar = u.pathname.match(/\/advertiser\/(AR\d+)/);
    if (ar) return { type: 'advertiser', value: ar[1], region };
    const dom = u.searchParams.get('domain');
    if (dom) return { type: 'domain', value: normalizeDomain(dom), region };
    return null;
}
