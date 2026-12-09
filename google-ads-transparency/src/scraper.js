// Scraping orchestration. All I/O comes in through `deps`, so the whole flow runs offline in tests.
//
// deps = {
//   http: { rpc(service, method, body) -> { status, json }, get(url) -> text|null },
//   pushData(records[]), charge(eventName, count) -> { eventChargeLimitReached },
//   budget?(eventNames[]) -> max items affordable (Infinity if unknown),
//   kv?: { get(key), set(key, value) }, log?, setStatus?(message, { terminal })
// }
import { createHash } from 'node:crypto';
import {
    FORMAT_CODE, PLATFORM_CODE, resolveRegion, buildAdUrl, buildAdvertiserUrl,
    parseSuggestions, parseCreativesPage, parseCreativeItem, parseCreativeDetail,
    parseContentJs, parseUrlParams, looksLikeDomain, normalizeDomain, parseTransparencyUrl,
} from './parse.js';

const DAY_MS = 86400000;
const MAX_PAGE_SIZE = 100;
const MAX_STALLED_PAGES = 5; // consecutive pages with nothing new → stop paginating
const WEBSITE_SAMPLE_MAX = 400;
const ENRICH_LOOKUP_CAP = 300;
const MONITOR_MAX_IDS = 200000;
const STATUS_EVERY_MS = 10000;
const AD_TEXT_FIELDS = ['adTextKind', 'adHeadline', 'adHeadlineDynamic', 'adDescription', 'adDisplayUrl', 'adBusinessName', 'adTextLines'];
const DETAIL_FIELDS = ['variationCount', 'variations', 'regionsShown', 'impressionsMin', 'impressionsMax', 'platformImpressions', 'platforms', 'audienceSelection', 'firstShownOnOrBefore'];
const YT_RE = /(?:ytimg\.com\/vi\/|youtube(?:-nocookie)?\.com\/embed\/|youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/;

export class UserInputError extends Error {
    constructor(message) {
        super(message);
        this.name = 'UserInputError';
        this.isUserInputError = true;
    }
}

/** Run `fn` over `items` with at most `n` in flight. Order of results matches input. */
export async function pool(items, n, fn) {
    const out = new Array(items.length);
    let next = 0;
    const worker = async () => {
        while (next < items.length) {
            const i = next++;
            out[i] = await fn(items[i], i);
        }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(n, items.length)) }, worker));
    return out;
}

function clampInt(v, min, max, def) {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
}

export function normalizeInput(raw = {}) {
    const adFormat = String(raw.adFormat || 'ALL').toUpperCase();
    return {
        resultType: raw.resultType === 'advertisers' ? 'advertisers' : 'ads',
        region: raw.region == null ? 'US' : String(raw.region),
        platforms: [...new Set((Array.isArray(raw.platforms) ? raw.platforms : [])
            .map((p) => String(p).toUpperCase()).filter((p) => PLATFORM_CODE[p] != null))],
        adFormat: FORMAT_CODE[adFormat] ? adFormat : 'ALL',
        startDate: raw.startDate || null,
        endDate: raw.endDate || null,
        maxAdsPerSearch: clampInt(raw.maxAdsPerSearch, 1, 50000, 100),
        maxAdvertisersPerQuery: clampInt(raw.maxAdvertisersPerQuery, 1, 50, 5),
        includeDetails: raw.includeDetails === true,
        detailConcurrency: clampInt(raw.detailConcurrency, 1, 20, 6),
        includeAdText: raw.includeAdText === true,
        resolveVideoIds: raw.resolveVideoIds !== false,
        onlyNewAds: raw.onlyNewAds === true,
        includeRawData: raw.includeRawData === true,
    };
}

/** One free-text input -> target. */
export function classifyTarget(raw, source = 'queries') {
    let s = String(raw ?? '').trim();
    if (!s) return null;
    if (/^adstransparency\.google\.com\//i.test(s)) s = `https://${s}`;
    if (/^https?:\/\//i.test(s)) {
        const t = parseTransparencyUrl(s);
        return t && (t.type !== 'domain' || t.value) ? { ...t, query: s } : { type: 'invalid', query: s };
    }
    if (/^AR\d{6,}$/i.test(s)) return { type: 'advertiser', value: s.toUpperCase(), region: null, query: s };
    if (/^CR\d{6,}$/i.test(s)) return { type: 'invalid', query: s };
    if (source === 'domains' || looksLikeDomain(s)) {
        const d = normalizeDomain(s);
        return d ? { type: 'domain', value: d, region: null, query: s } : { type: 'invalid', query: s };
    }
    return { type: 'name', value: s, region: null, query: s };
}

function targetKey(t) {
    const id = t.type === 'creative' ? `${t.advertiserId}/${t.creativeId}` : String(t.value).toLowerCase();
    return `${t.type}|${id}|${(t.region || '').toUpperCase()}`;
}

/** Collect targets from every input field, deduped, in input order. */
export function collectTargets(raw = {}) {
    const found = [];
    const add = (v, source) => { const t = classifyTarget(v, source); if (t) found.push(t); };
    for (const q of raw.queries || []) add(q, 'queries');
    for (const d of raw.domains || []) add(d, 'domains');
    for (const a of raw.advertiserIds || []) add(a, 'advertiserIds');
    for (const u of raw.startUrls || []) add(typeof u === 'string' ? u : u?.url, 'startUrls');
    for (const line of String(raw.urlsFromFile || '').split(/[\r\n,]+/)) add(line, 'urlsFromFile');
    const targets = [];
    const invalid = [];
    const keys = new Set();
    for (const t of found) {
        if (t.type === 'invalid') { invalid.push(t.query); continue; }
        const k = targetKey(t);
        if (keys.has(k)) continue;
        keys.add(k);
        targets.push(t);
    }
    return { targets, invalid };
}

function startOfUtcDay(ms) {
    const d = new Date(ms);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Datepicker value ("2026-01-31", ISO, "7 days", "today") -> epoch ms (UTC day start, or day end). */
export function parseDateInput(v, now = Date.now(), endOfDay = false) {
    if (v == null || v === '') return null;
    const s = String(v).trim().toLowerCase();
    let ms;
    const rel = s.match(/^(\d+)\s*(d|days?|w|weeks?|m|months?|y|years?)(?:\s+ago)?$/);
    if (s === 'today' || s === 'now') ms = now;
    else if (s === 'yesterday') ms = now - DAY_MS;
    else if (rel) {
        const n = Number(rel[1]);
        const unit = rel[2][0];
        const d = new Date(now);
        if (unit === 'd') d.setUTCDate(d.getUTCDate() - n);
        else if (unit === 'w') d.setUTCDate(d.getUTCDate() - 7 * n);
        else if (unit === 'm') d.setUTCMonth(d.getUTCMonth() - n);
        else d.setUTCFullYear(d.getUTCFullYear() - n);
        ms = d.getTime();
    } else {
        ms = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00Z` : String(v).trim());
    }
    if (!Number.isFinite(ms)) return NaN;
    const day = startOfUtcDay(ms);
    return endOfDay ? day + DAY_MS - 1 : day;
}

/** The Transparency Center only covers the last 12 months: clamp, or report the range as out of window. */
export function resolveDates(startDate, endDate, now = Date.now()) {
    const start = parseDateInput(startDate, now, false);
    const end = parseDateInput(endDate, now, true);
    if (Number.isNaN(start)) throw new UserInputError(`Invalid startDate "${startDate}". Use YYYY-MM-DD.`);
    if (Number.isNaN(end)) throw new UserInputError(`Invalid endDate "${endDate}". Use YYYY-MM-DD.`);
    if (start != null && end != null && start > end) throw new UserInputError('startDate is after endDate.');
    const windowStart = startOfUtcDay(now - 365 * DAY_MS);
    if (end != null && end < windowStart) return { active: true, outOfWindow: true, start, end, clamped: false };
    const clamped = start != null && start < windowStart;
    return { active: start != null || end != null, outOfWindow: false, start: clamped ? windowStart : start, end, clamped };
}

/** SearchCreatives request body. Keys mirror what the Transparency Center web app sends. */
export function creativesBody({ advertiserId = null, domain = null, regionRpc = null, formatCode = null, platformCodes = null, pageSize = 40, token = null }) {
    const f = { 12: { 1: domain || '', 2: true } };
    if (advertiserId) f['13'] = { 1: [advertiserId] };
    if (regionRpc) f['8'] = [regionRpc];
    if (formatCode) f['4'] = formatCode;
    if (platformCodes?.length) f['14'] = platformCodes;
    const body = { 2: pageSize, 3: f };
    if (token) body['4'] = token;
    body['7'] = { 1: 1 };
    return body;
}

function sha1(s) {
    return createHash('sha1').update(s).digest('hex');
}

const NOOP_LOG = { info() {}, warning() {}, error() {}, debug() {} };

export async function runScraper(rawInput = {}, deps = {}) {
    const input = normalizeInput(rawInput);
    const log = deps.log || NOOP_LOG;
    const http = deps.http;
    const notes = [];
    const noteSet = new Set();
    const note = (msg) => {
        if (noteSet.has(msg)) return;
        noteSet.add(msg);
        notes.push(msg);
        log.warning(msg);
    };
    const st = {
        seen: new Set(),
        enrich: new Map(),
        lookups: 0,
        enrichFailures: 0,
        enrichDisabled: false,
        detailFailures: 0,
        detailsDisabled: false,
        platformsDropped: false,
        stop: false,
        stopReason: null,
        failedTargets: 0,
        lastStatusAt: 0,
        counts: { ads: 0, advertisers: 0, detail: 0, adText: 0 },
    };
    const formatCode = input.adFormat === 'ALL' ? null : FORMAT_CODE[input.adFormat];
    const platformCodes = input.platforms.map((p) => PLATFORM_CODE[p]);

    const setStatus = async (msg, terminal = false) => {
        if (!deps.setStatus) return;
        try { await deps.setStatus(msg.length > 900 ? `${msg.slice(0, 897)}...` : msg, { terminal }); } catch { /* status is cosmetic */ }
    };
    const budget = (events) => {
        if (!deps.budget) return Infinity;
        try {
            const n = deps.budget(events);
            return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : Infinity;
        } catch { return Infinity; }
    };
    const charge = async (eventName, count) => {
        if (!count || !deps.charge) return { eventChargeLimitReached: false };
        try { return (await deps.charge(eventName, count)) || { eventChargeLimitReached: false }; } catch (err) {
            log.warning(`Charging "${eventName}" failed: ${err.message}`);
            return { eventChargeLimitReached: false };
        }
    };
    const stopForBudget = () => {
        st.stop = true;
        st.stopReason = 'Stopped: the maximum charge you set for this run was reached.';
    };

    // ---------- input ----------
    const { targets, invalid } = collectTargets(rawInput);
    if (invalid.length) note(`Skipped ${invalid.length} input value(s) that are not a name, website, advertiser ID or Ads Transparency URL: ${invalid.slice(0, 3).join(', ')}${invalid.length > 3 ? ', ...' : ''}.`);
    if (!targets.length) {
        throw new UserInputError('No valid input. Add at least one advertiser name, website, advertiser ID (AR...) or Ads Transparency Center URL to "queries".');
    }
    const globalRegion = resolveRegion(input.region);
    if (!globalRegion) throw new UserInputError(`Unknown region "${input.region}". Use a 2-letter country code (US, GB, DE...) or "anywhere".`);
    const dates = resolveDates(input.startDate, input.endDate, deps.now ? deps.now() : Date.now());
    if (dates.outOfWindow) {
        const msg = 'The date range ends more than 12 months ago. The Google Ads Transparency Center only shows the last 12 months, so nothing was scraped and nothing was charged.';
        await setStatus(msg, true);
        return { ...st.counts, notes: [msg], stopReason: null, failedTargets: 0, targets: targets.length, outOfWindow: true, message: msg };
    }
    if (dates.clamped) note(`startDate is older than 12 months; it was moved to ${new Date(dates.start).toISOString().slice(0, 10)} (the Transparency Center only covers the last 12 months).`);

    // ---------- source calls ----------
    const rpc = (service, method, body) => http.rpc(service, method, body);

    async function suggestions(q) {
        const r = await rpc('SearchService', 'SearchSuggestions', { 1: q, 2: 10, 3: 10 });
        if (r.status !== 200 || !r.json) return { advertisers: [], domains: [], status: r.status };
        const s = parseSuggestions(r.json);
        for (const a of s.advertisers) cacheAdvertiser(a);
        return s;
    }

    function cacheAdvertiser(a) {
        if (!a?.advertiserId || st.enrich.get(a.advertiserId)) return;
        st.enrich.set(a.advertiserId, {
            name: a.name, countryCode: a.countryCode,
            low: a.approxAdCountLow, high: a.approxAdCountHigh,
        });
    }

    /** Make sure the advertiser country cache has an entry for `ar`. */
    async function ensureAdvertiser(ar, name) {
        if (!ar || !name || st.enrich.has(ar) || st.enrichDisabled) return;
        if (st.lookups >= ENRICH_LOOKUP_CAP) {
            note(`Advertiser country lookups are capped at ${ENRICH_LOOKUP_CAP} per run; some ads have advertiserCountry = null.`);
            return;
        }
        st.lookups++;
        try {
            const r = await suggestions(name);
            if (r.status == null || r.status === 400 || r.status === 404) {
                if (!st.enrich.has(ar)) st.enrich.set(ar, null);
            }
        } catch (err) {
            st.enrichFailures++;
            log.debug?.(`Advertiser lookup failed for ${ar}: ${err.message}`);
            if (st.enrichFailures >= 2) {
                st.enrichDisabled = true;
                note('Advertiser country lookups were turned off for this run because the source was rate limiting.');
            }
        }
    }

    async function fetchCreativesPage(filter, pageSize, token) {
        const make = (withPlatforms) => creativesBody({ ...filter, formatCode, platformCodes: withPlatforms ? platformCodes : null, pageSize, token });
        const usePlatforms = platformCodes.length > 0 && !st.platformsDropped;
        let r = await rpc('SearchService', 'SearchCreatives', make(usePlatforms));
        if (r.status === 400 && usePlatforms) {
            st.platformsDropped = true;
            note('The source rejected the platform filter, so it was not applied; results include all platforms.');
            r = await rpc('SearchService', 'SearchCreatives', make(false));
        }
        if (r.status !== 200 || !r.json) return { error: `HTTP ${r.status}` };
        return parseCreativesPage(r.json);
    }

    async function maybeStatus() {
        const now = Date.now();
        if (now - st.lastStatusAt < STATUS_EVERY_MS) return;
        st.lastStatusAt = now;
        await setStatus(input.resultType === 'ads' ? `Saved ${st.counts.ads} ads so far...` : `Saved ${st.counts.advertisers} advertisers so far...`);
    }

    // ---------- ads mode ----------
    function passesFilters(rec) {
        if (formatCode && rec.format && rec.format !== input.adFormat) return false;
        if (dates.active) {
            const first = rec.firstShown ? Date.parse(rec.firstShown) : null;
            const last = rec.lastShown ? Date.parse(rec.lastShown) : null;
            if (dates.start != null && last != null && last < dates.start) return false;
            if (dates.end != null && first != null && first > dates.end) return false;
        }
        return true;
    }

    async function resolveContent(entries) {
        const jobs = entries.filter(({ rec }) => rec._contentJsUrl && (
            (rec.format === 'VIDEO' && input.resolveVideoIds)
            || (rec.format === 'TEXT' && input.includeAdText)
            || (rec.format === 'IMAGE' && !rec.imageUrl && input.includeDetails)));
        await pool(jobs, input.detailConcurrency, async (e) => {
            let js = null;
            try { js = await http.get(e.rec._contentJsUrl); } catch (err) { log.debug?.(`Preview fetch failed: ${err.message}`); }
            if (!js) return;
            const c = parseContentJs(js, e.rec.format);
            const r = e.rec;
            if (c.youtubeVideoId) Object.assign(r, { youtubeVideoId: c.youtubeVideoId, youtubeUrl: c.youtubeUrl, thumbnailUrl: c.thumbnailUrl });
            if (r.width == null && c.width) r.width = c.width;
            if (r.height == null && c.height) r.height = c.height;
            if (!r.imageUrl && c.imageUrl) r.imageUrl = c.imageUrl;
            if (c.text) e.text = c.text;
        });
    }

    async function fetchDetail(e) {
        if (e.detail || st.detailsDisabled) return;
        try {
            const r = await rpc('LookupService', 'GetCreativeById', { 1: e.rec.advertiserId, 2: e.rec.creativeId, 5: { 1: 1 } });
            if (r.status === 200 && r.json) {
                const d = parseCreativeDetail(r.json);
                if (d) { e.detail = d; e.detailJson = r.json; }
            }
        } catch (err) {
            st.detailFailures++;
            log.debug?.(`Detail failed for ${e.rec.creativeId}: ${err.message}`);
            if (st.detailFailures >= 3) {
                st.detailsDisabled = true;
                note('Ad details could not be loaded (the source was rate limiting); the remaining ads were saved without details and details were not charged.');
            }
        }
    }

    function finalizeAd(e) {
        const rec = { ...e.rec };
        if (rec.format === 'VIDEO' && !rec.youtubeVideoId && rec.previewUrl) {
            const m = rec.previewUrl.match(YT_RE);
            if (m) Object.assign(rec, { youtubeVideoId: m[1], youtubeUrl: `https://www.youtube.com/watch?v=${m[1]}`, thumbnailUrl: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` });
        }
        delete rec._contentJsUrl;
        if (input.includeAdText) {
            for (const k of AD_TEXT_FIELDS) rec[k] = e.text ? (e.text[k] ?? null) : null;
        }
        if (input.includeDetails) {
            const d = e.detail;
            for (const k of DETAIL_FIELDS) rec[k] = d ? (d[k] ?? null) : null;
            if (d) {
                rec.variations = d.variations.map(({ _contentJsUrl, ...v }) => v);
                if (d.legalName) rec.advertiserLegalName = d.legalName;
                if (!rec.lastShown && d.lastShown) rec.lastShown = d.lastShown;
            }
        }
        if (input.includeRawData) rec.rawData = { item: e.item ?? null, detail: e.detailJson ?? e.rawDetail ?? null };
        return rec;
    }

    async function emitAds(entriesIn, state) {
        const events = input.includeDetails ? ['ad', 'detail'] : ['ad'];
        const affordable = budget(events);
        if (affordable <= 0) { stopForBudget(); return; }
        const entries = entriesIn.slice(0, affordable);
        const cut = entries.length < entriesIn.length;

        await pool([...new Set(entries.map((e) => e.rec.advertiserId))], input.detailConcurrency, async (ar) => {
            const e = entries.find((x) => x.rec.advertiserId === ar);
            await ensureAdvertiser(ar, e.rec.advertiserName);
        });
        for (const { rec } of entries) {
            const c = st.enrich.get(rec.advertiserId);
            rec.advertiserCountry = c?.countryCode ?? null;
        }
        await resolveContent(entries);
        if (input.includeDetails) await pool(entries, input.detailConcurrency, fetchDetail);

        const records = entries.map(finalizeAd);
        await deps.pushData(records);
        const nDetail = input.includeDetails ? entries.filter((e) => e.detail).length : 0;
        const nText = input.includeAdText ? entries.filter((e) => e.text).length : 0;
        const results = [await charge('ad', records.length), await charge('detail', nDetail), await charge('adText', nText)];
        st.counts.ads += records.length;
        st.counts.detail += nDetail;
        st.counts.adText += nText;
        state.emitted += records.length;
        if (state.monitorSeen) for (const r of records) state.monitorSeen.add(r.creativeId);
        if (cut || results.some((r) => r?.eventChargeLimitReached)) stopForBudget();
        await maybeStatus();
    }

    function claim(rec, regionCode, state) {
        const key = `${rec.creativeId}|${regionCode}`;
        if (st.seen.has(key)) return false;
        st.seen.add(key);
        return !state.monitorSeen?.has(rec.creativeId);
    }

    async function scanAds(t, filter, state) {
        const label = t.query;
        const clientFiltered = dates.active || !!state.monitorSeen;
        const scanCap = Math.max(input.maxAdsPerSearch * 10, 1000);
        const seenTokens = new Set();
        let stalled = 0;
        let token = null;
        let scanned = 0;
        while (!st.stop && state.emitted < state.limit) {
            const remaining = state.limit - state.emitted;
            const pageSize = clientFiltered ? MAX_PAGE_SIZE : Math.min(MAX_PAGE_SIZE, remaining);
            const page = await fetchCreativesPage({ ...filter, regionRpc: t.regionInfo.rpcValue }, pageSize, token);
            if (page.error) {
                note(`"${label}": stopped early (${page.error}); the ads collected before that were kept.`);
                break;
            }
            scanned += page.items.length;
            const entries = [];
            for (const item of page.items) {
                const rec = parseCreativeItem(item, t.regionInfo.code);
                if (!rec.creativeId || !passesFilters(rec) || !claim(rec, t.regionInfo.code, state)) continue;
                rec.matchedQuery = t.query;
                entries.push({ rec, item });
                if (entries.length >= remaining) break;
            }
            if (entries.length) await emitAds(entries, state);
            if (!page.nextToken || !page.items.length) break;
            stalled = entries.length ? 0 : stalled + 1;
            if (seenTokens.has(page.nextToken) || stalled >= MAX_STALLED_PAGES) break;
            seenTokens.add(page.nextToken);
            if (scanned >= scanCap) {
                if (state.emitted < state.limit) note(`"${label}": scanned ${scanned} ads to apply your date / new-ads filters and stopped there.`);
                break;
            }
            token = page.nextToken;
        }
    }

    async function adsFromCreative(t, state) {
        const r = await rpc('LookupService', 'GetCreativeById', { 1: t.advertiserId, 2: t.creativeId, 5: { 1: 1 } });
        const d = r.status === 200 && r.json ? parseCreativeDetail(r.json) : null;
        if (!d) {
            note(`"${t.query}": ad not found${r.status !== 200 ? ` (HTTP ${r.status})` : ''}.`);
            return;
        }
        const v0 = d.variations[0] || {};
        const ar = d.advertiserId || t.advertiserId;
        const cr = d.creativeId || t.creativeId;
        const rec = {
            creativeId: cr,
            advertiserId: ar,
            advertiserName: d.legalName,
            domain: null,
            format: d.format,
            firstShown: null,
            lastShown: d.lastShown,
            shownForDays: null,
            previewType: v0.type ?? null,
            imageUrl: v0.imageUrl ?? null,
            previewUrl: v0.previewUrl ?? null,
            width: v0.width ?? null,
            height: v0.height ?? null,
            googleCreativeId: v0.googleCreativeId ?? null,
            googleCustomerId: parseUrlParams(v0._contentJsUrl).googleCustomerId,
            adGroupId: v0.adGroupId ?? null,
            versionId: null,
            adUrl: buildAdUrl(ar, cr, t.regionInfo.code),
            region: t.regionInfo.code,
            advertiserCountry: null,
            advertiserLegalName: d.legalName,
            youtubeVideoId: null,
            youtubeUrl: null,
            thumbnailUrl: null,
            matchedQuery: t.query,
            _contentJsUrl: v0._contentJsUrl ?? null,
        };
        if (!passesFilters(rec)) {
            note(`"${t.query}": the ad does not match your format / date filters, so it was skipped.`);
            return;
        }
        if (!claim(rec, t.regionInfo.code, state)) return;
        const entry = { rec, item: null, rawDetail: r.json };
        if (input.includeDetails) Object.assign(entry, { detail: d, detailJson: r.json });
        await emitAds([entry], state);
    }

    function monitorKey(t) {
        const sig = JSON.stringify({
            t: targetKey(t),
            r: t.regionInfo.code,
            f: { format: input.adFormat, platforms: [...input.platforms].sort(), start: input.startDate, end: input.endDate },
        });
        return `seen-${sha1(sig)}`;
    }

    async function runAdsTarget(t) {
        const state = { emitted: 0, limit: input.maxAdsPerSearch, monitorSeen: null };
        let key = null;
        if (input.onlyNewAds && deps.kv) {
            key = monitorKey(t);
            const prev = await deps.kv.get(key);
            state.monitorSeen = new Set(Array.isArray(prev?.ids) ? prev.ids : []);
        }
        try {
            if (t.type === 'creative') {
                await adsFromCreative(t, state);
            } else if (t.type === 'name') {
                const sug = await suggestions(t.value);
                const advs = sug.advertisers.slice(0, input.maxAdvertisersPerQuery);
                if (!advs.length) {
                    const d = sug.domains[0];
                    if (d) {
                        note(`"${t.query}": no advertiser with that name, so ads for the website ${d} were collected instead.`);
                        await scanAds(t, { domain: d }, state);
                    } else {
                        note(`"${t.query}": no advertiser or website matched.`);
                    }
                }
                for (const a of advs) {
                    if (st.stop || state.emitted >= state.limit) break;
                    await scanAds(t, { advertiserId: a.advertiserId }, state);
                }
            } else if (t.type === 'domain') {
                await scanAds(t, { domain: t.value }, state);
            } else if (t.type === 'advertiser') {
                await scanAds(t, { advertiserId: t.value }, state);
            }
        } finally {
            if (key && state.monitorSeen) {
                const ids = [...state.monitorSeen].slice(-MONITOR_MAX_IDS);
                try { await deps.kv.set(key, { ids, target: t.query, region: t.regionInfo.code, updatedAt: new Date().toISOString() }); } catch (err) {
                    log.warning(`Could not save the new-ads monitor state: ${err.message}`);
                }
            }
        }
        if (state.emitted === 0 && !st.stop && t.type !== 'creative') {
            note(`"${t.query}": no ${state.monitorSeen ? 'new ' : ''}ads found in region ${t.regionInfo.code} with the current filters.`);
        }
    }

    // ---------- advertisers mode ----------
    function advRecord(a, t) {
        return {
            advertiserId: a.advertiserId,
            name: a.name ?? null,
            countryCode: a.countryCode ?? null,
            legalName: a.legalName ?? null,
            approxAdCountLow: a.approxAdCountLow ?? null,
            approxAdCountHigh: a.approxAdCountHigh ?? null,
            adsInSample: a.adsInSample ?? null,
            matchedQuery: t.query,
            matchedVia: a.matchedVia,
            matchedDomain: a.matchedDomain ?? null,
            region: t.regionInfo.code,
            advertiserUrl: buildAdvertiserUrl(a.advertiserId, t.regionInfo.code),
        };
    }

    async function emitAdvertisers(recsIn) {
        const recs = recsIn.filter((r) => {
            const k = `${r.advertiserId}|${r.region}`;
            if (st.seen.has(k)) return false;
            st.seen.add(k);
            return true;
        });
        if (!recs.length) return;
        const affordable = budget(['advertiser']);
        if (affordable <= 0) { stopForBudget(); return; }
        const out = recs.slice(0, affordable);
        await deps.pushData(out);
        const res = await charge('advertiser', out.length);
        st.counts.advertisers += out.length;
        if (out.length < recs.length || res?.eventChargeLimitReached) stopForBudget();
        await maybeStatus();
    }

    async function advertisersFromWebsite(t, domain) {
        const sampleMax = Math.min(input.maxAdsPerSearch, WEBSITE_SAMPLE_MAX);
        const groups = new Map();
        let token = null;
        let scanned = 0;
        while (scanned < sampleMax && !st.stop) {
            const page = await fetchCreativesPage({ domain, regionRpc: t.regionInfo.rpcValue }, Math.min(MAX_PAGE_SIZE, sampleMax - scanned), token);
            if (page.error) {
                note(`"${t.query}": stopped sampling ads early (${page.error}).`);
                break;
            }
            for (const item of page.items) {
                const ar = item?.['1'];
                if (!ar) continue;
                const g = groups.get(ar) || { advertiserId: ar, name: item['12'] ?? null, count: 0 };
                g.count++;
                groups.set(ar, g);
            }
            scanned += page.items.length;
            if (!page.nextToken || !page.items.length || page.nextToken === token) break;
            token = page.nextToken;
        }
        const top = [...groups.values()].sort((a, b) => b.count - a.count).slice(0, input.maxAdvertisersPerQuery);
        if (!top.length) {
            note(`"${t.query}": no advertisers found running ads for ${domain} in region ${t.regionInfo.code}.`);
            return;
        }
        for (const g of top) await ensureAdvertiser(g.advertiserId, g.name);
        await emitAdvertisers(top.map((g) => {
            const c = st.enrich.get(g.advertiserId);
            return advRecord({
                advertiserId: g.advertiserId, name: g.name, countryCode: c?.countryCode,
                legalName: g.name, approxAdCountLow: c?.low, approxAdCountHigh: c?.high, adsInSample: g.count,
                matchedVia: 'website', matchedDomain: domain,
            }, t);
        }));
    }

    async function advertiserById(t, ar) {
        const page = await fetchCreativesPage({ advertiserId: ar, regionRpc: t.regionInfo.rpcValue }, 1, null);
        if (page.error) {
            note(`"${t.query}": advertiser could not be loaded (${page.error}).`);
            return;
        }
        const name = page.items[0]?.['12'] ?? null;
        await ensureAdvertiser(ar, name);
        const c = st.enrich.get(ar);
        if (!name && !c) note(`"${t.query}": no ads found for this advertiser in region ${t.regionInfo.code}.`);
        await emitAdvertisers([advRecord({
            advertiserId: ar, name: name ?? c?.name, countryCode: c?.countryCode,
            legalName: name, approxAdCountLow: page.totalLow ?? c?.low, approxAdCountHigh: page.totalHigh ?? c?.high,
            adsInSample: null, matchedVia: 'advertiser id', matchedDomain: null,
        }, t)]);
    }

    async function runAdvertisersTarget(t) {
        if (t.type === 'name') {
            const sug = await suggestions(t.value);
            const advs = sug.advertisers.slice(0, input.maxAdvertisersPerQuery);
            if (!advs.length) {
                const d = sug.domains[0];
                if (d) {
                    note(`"${t.query}": no advertiser with that name, so advertisers running ads for the website ${d} were listed instead.`);
                    await advertisersFromWebsite(t, d);
                } else {
                    note(`"${t.query}": no advertiser or website matched.`);
                }
                return;
            }
            await emitAdvertisers(advs.map((a) => advRecord({
                ...a, legalName: a.name, adsInSample: null, matchedVia: 'advertiser name', matchedDomain: null,
            }, t)));
        } else if (t.type === 'domain') {
            await advertisersFromWebsite(t, t.value);
        } else if (t.type === 'advertiser') {
            await advertiserById(t, t.value);
        } else if (t.type === 'creative') {
            await advertiserById(t, t.advertiserId);
        }
    }

    // ---------- main loop ----------
    let consecutiveFailures = 0;
    for (const t of targets) {
        if (st.stop) break;
        t.regionInfo = t.region ? resolveRegion(t.region) : globalRegion;
        if (!t.regionInfo) {
            note(`"${t.query}": unknown region "${t.region}" in the URL, skipped.`);
            continue;
        }
        try {
            if (input.resultType === 'ads') await runAdsTarget(t);
            else await runAdvertisersTarget(t);
            consecutiveFailures = 0;
        } catch (err) {
            if (err?.isUserInputError) throw err;
            st.failedTargets++;
            consecutiveFailures++;
            note(`"${t.query}": failed (${err.message}). Results collected before the failure were kept.`);
            if (consecutiveFailures >= 2) {
                st.stop = true;
                st.stopReason = 'Stopped early: Google is rate limiting requests right now. Try again later, or keep the RESIDENTIAL proxy selected.';
            }
        }
    }

    const total = input.resultType === 'ads' ? st.counts.ads : st.counts.advertisers;
    const head = input.resultType === 'ads'
        ? `Saved ${st.counts.ads} ad${st.counts.ads === 1 ? '' : 's'}${input.includeDetails ? ` (${st.counts.detail} with details)` : ''}${input.includeAdText ? ` (${st.counts.adText} with ad text)` : ''}`
        : `Saved ${st.counts.advertisers} advertiser${st.counts.advertisers === 1 ? '' : 's'}`;
    const parts = [`${head} from ${targets.length} input${targets.length === 1 ? '' : 's'}.`];
    if (st.stopReason) parts.push(st.stopReason);
    if (notes.length) parts.push(notes.slice(0, 3).join(' ') + (notes.length > 3 ? ` (+${notes.length - 3} more notes in the log)` : ''));
    const message = parts.join(' ');
    await setStatus(message, true);
    log.info(message);
    return {
        ...st.counts,
        total,
        notes,
        stopReason: st.stopReason,
        failedTargets: st.failedTargets,
        targets: targets.length,
        outOfWindow: false,
        message,
    };
}
