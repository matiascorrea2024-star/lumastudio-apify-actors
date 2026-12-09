// Google News RSS scraper core. No browser, no internal APIs: only the public RSS feeds.
// deps contract:
//   http.get(url) -> {status, body}
//   pushData(records[]) ; charge(eventName, count) -> {eventChargeLimitReached}
//   budget?(eventNames[]) -> number|Infinity ; kv?: {get,set} ; log? ; setStatus?(msg,{terminal}) ; now()
import { parseRss } from './parse.js';

export const EVENT = 'article-scraped';
const BASE = 'https://news.google.com/rss';
const SECTIONS = ['WORLD', 'NATION', 'BUSINESS', 'TECHNOLOGY', 'ENTERTAINMENT', 'SPORTS', 'SCIENCE', 'HEALTH'];
const TOP_ALIASES = ['TOP', 'TOP_STORIES', 'HEADLINES', 'TOPSTORIES', 'HOME'];
const DAY = 86400000;

export class UserInputError extends Error {
    constructor(message) { super(message); this.name = 'UserInputError'; this.isUserInputError = true; }
}

export async function pool(items, n, fn) {
    const out = new Array(items.length);
    let next = 0;
    const worker = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(n, items.length)) }, worker));
    return out;
}

function clampInt(v, min, max, def) {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
}

function toList(v) {
    if (v == null) return [];
    if (Array.isArray(v)) return v.flatMap(toList);
    const s = String(v).trim();
    if (!s) return [];
    return [s];
}

// ---------- editions (hl / gl / ceid) ----------
const LATAM = new Set(['AR', 'MX', 'CO', 'CL', 'PE', 'VE', 'EC', 'GT', 'CU', 'BO', 'DO', 'HN', 'PY', 'SV', 'NI', 'CR', 'PA', 'UY', 'PR', 'US']);

export function resolveEdition(countryIn, languageIn) {
    const country = String(countryIn || 'US').trim().toUpperCase().slice(0, 2) || 'US';
    let lang = String(languageIn || 'en').trim().replace('_', '-');
    const base = lang.split('-')[0].toLowerCase() || 'en';
    const cands = [];
    const add = (hl, ceidLang) => {
        const e = { hl, gl: country, ceid: `${country}:${ceidLang}` };
        if (!cands.some((c) => c.hl === e.hl && c.ceid === e.ceid)) cands.push(e);
    };
    if (base === 'en') {
        add(`en-${country}`, 'en'); add('en', 'en');
    } else if (base === 'es') {
        if (country === 'ES') { add('es', 'es'); add('es-419', 'es-419'); }
        else if (LATAM.has(country)) { add('es-419', 'es-419'); add('es', 'es'); }
        else { add('es', 'es'); add('es-419', 'es-419'); }
    } else if (base === 'pt') {
        if (country === 'BR') { add('pt-BR', 'pt-419'); add('pt-BR', 'pt'); }
        else { add('pt-PT', 'pt-150'); add('pt-PT', 'pt'); add('pt-BR', 'pt-419'); }
    } else if (base === 'zh') {
        if (country === 'TW' || country === 'HK') { add('zh-TW', 'zh-Hant'); add('zh-HK', 'zh-Hant'); }
        else { add('zh-CN', 'zh-Hans'); add('zh-CN', 'zh'); }
    } else {
        // explicit regional code given (e.g. "fr-CA") -> try it after the plain language
        add(base, base);
        if (lang.includes('-')) add(lang, base);
        add(`${base}-${country}`, base);
    }
    return cands;
}

export function editionParams(ed) {
    return `hl=${encodeURIComponent(ed.hl)}&gl=${encodeURIComponent(ed.gl)}&ceid=${encodeURIComponent(ed.ceid)}`;
}

export function buildSearchUrl(q, ed) {
    return `${BASE}/search?q=${encodeURIComponent(q)}&${editionParams(ed)}`;
}

export function buildTopicUrl(topic, ed) {
    const t = String(topic).trim();
    const up = t.toUpperCase();
    if (TOP_ALIASES.includes(up)) return `${BASE}?${editionParams(ed)}`;
    if (SECTIONS.includes(up)) return `${BASE}/headlines/section/topic/${up}?${editionParams(ed)}`;
    // a full Google News topic URL or a raw topic ID
    const m = t.match(/topics\/([A-Za-z0-9_-]{10,})/);
    const id = m ? m[1] : t;
    if (/^[A-Za-z0-9_-]{10,}$/.test(id)) return `${BASE}/topics/${id}?${editionParams(ed)}`;
    return null;
}

// ---------- time ranges ----------
const RANGE_DAYS = { '1h': 1 / 24, '1d': 1, '7d': 7, '30d': 30, '1y': 365, all: Infinity };

export function normalizeTimeRange(v) {
    if (v == null || v === '') return null;
    const s = String(v).trim().toLowerCase().replace(/^(last|past)\s*/, '');
    if (['all', 'any', 'anytime', 'any time', 'none', 'off'].includes(s)) return 'all';
    const alias = { '24h': '1d', '1w': '7d', '1m': '30d', '12m': '1y', '365d': '1y', hour: '1h', day: '1d', week: '7d', month: '30d', year: '1y' };
    if (alias[s]) return alias[s];
    if (RANGE_DAYS[s] !== undefined) return s;
    const m = s.match(/^(\d+)\s*(h|hr|hrs|hour|hours|d|day|days|w|wk|week|weeks|m|mo|month|months|y|yr|year|years)$/);
    if (!m) throw new UserInputError(`Unsupported time range "${v}". Use 1h, 1d, 7d, 30d, 1y, all or e.g. "3d", "2w", "6m".`);
    const n = Math.max(1, Number(m[1]));
    const u = m[2][0];
    if (u === 'h') return n >= 24 ? `${Math.round(n / 24)}d` : `${n}h`;
    if (u === 'd') return `${n}d`;
    if (u === 'w') return `${n * 7}d`;
    if (u === 'm') return `${n * 30}d`;
    return `${n * 365}d`;
}

function rangeDays(tr) {
    if (!tr) return 0;
    if (RANGE_DAYS[tr] !== undefined) return RANGE_DAYS[tr];
    const m = tr.match(/^(\d+)(h|d)$/);
    if (!m) return 0;
    return m[2] === 'h' ? Number(m[1]) / 24 : Number(m[1]);
}

function ymd(ms) { return new Date(ms).toISOString().slice(0, 10); }

function parseDate(v, field) {
    if (v == null || v === '') return null;
    const s = String(v).trim();
    const rel = s.match(/^(\d+)\s*(day|days|week|weeks|month|months|year|years)(\s+ago)?$/i);
    if (rel) return { rel: Number(rel[1]) * ({ d: 1, w: 7, m: 30, y: 365 }[rel[2][0].toLowerCase()]) };
    const ms = Date.parse(s.length === 10 ? `${s}T00:00:00Z` : s);
    if (!Number.isFinite(ms)) throw new UserInputError(`Invalid ${field} "${v}". Use YYYY-MM-DD.`);
    return { ms: Date.UTC(new Date(ms).getUTCFullYear(), new Date(ms).getUTCMonth(), new Date(ms).getUTCDate()) };
}

const HAS_DATE_OP = /\b(when|after|before):/i;

// ---------- input ----------
export function normalizeInput(input = {}, nowMs = Date.now()) {
    const queries = [...new Set([...toList(input.queries), ...toList(input.keywords), ...toList(input.query), ...toList(input.searchTerms)])];
    const topics = [...new Set([...toList(input.topics), ...toList(input.topic)])];
    const maxItems = clampInt(input.maxItems ?? input.maxArticles ?? input.maxArticlesPerQuery ?? input.maxResults, 1, 5000, 25);

    let country = input.country;
    let language = input.language;
    const rl = input.region_language || input.regionLanguage || input.edition
        || (typeof input.language === 'string' && input.language.includes(':') ? input.language : null);
    if (rl) {
        const [cc, lg] = String(rl).split(':');
        country = cc; language = lg;
    }
    const editions = resolveEdition(country || 'US', language || 'en');

    let timeRange = normalizeTimeRange(input.timeframe ?? input.openEndedDateRange ?? input.timeRange ?? input.period);
    const from = parseDate(input.dateFrom ?? input.startDate, 'dateFrom');
    const to = parseDate(input.dateTo ?? input.endDate, 'dateTo');
    let fromMs = null; let toMs = null;
    if (from || to) {
        const today = Date.UTC(new Date(nowMs).getUTCFullYear(), new Date(nowMs).getUTCMonth(), new Date(nowMs).getUTCDate());
        fromMs = from ? (from.rel != null ? today - from.rel * DAY : from.ms) : null;
        toMs = to ? (to.rel != null ? today - to.rel * DAY : to.ms) : today;
        if (fromMs != null && toMs < fromMs) throw new UserInputError('dateTo must be on or after dateFrom.');
        timeRange = null;
    } else if (!timeRange) {
        timeRange = '7d';
    }

    if (!queries.length && !topics.length) queries.push('artificial intelligence');
    const splitByDay = input.splitByDay !== false && input.deepSearch !== false;
    return {
        queries, topics, maxItems, editions,
        country: String(country || 'US').toUpperCase().slice(0, 2), language: String(language || 'en'),
        timeRange, fromMs, toMs, splitByDay,
        onlyNew: !!(input.onlyNew || input.onlyNewArticles),
        concurrency: clampInt(input.maxConcurrency, 1, 5, 2),
        includeRelated: input.includeRelatedArticles !== false,
    };
}

function dateQuery(q, cfg) {
    if (HAS_DATE_OP.test(q)) return q;
    if (cfg.fromMs != null || cfg.toMs != null) {
        const parts = [q];
        if (cfg.fromMs != null) parts.push(`after:${ymd(cfg.fromMs)}`);
        if (cfg.toMs != null) parts.push(`before:${ymd(cfg.toMs + DAY)}`);
        return parts.join(' ');
    }
    if (!cfg.timeRange || cfg.timeRange === 'all') return q;
    return `${q} when:${cfg.timeRange}`;
}

// windows newest -> oldest, each [startMs, endMs) as YYYY-MM-DD bounds
function windowsFor(q, cfg, nowMs) {
    if (HAS_DATE_OP.test(q)) return [];
    const today = Date.UTC(new Date(nowMs).getUTCFullYear(), new Date(nowMs).getUTCMonth(), new Date(nowMs).getUTCDate());
    let start; let end;
    if (cfg.fromMs != null || cfg.toMs != null) {
        end = (cfg.toMs ?? today) + DAY;
        start = cfg.fromMs ?? end - 365 * DAY;
    } else {
        const d = rangeDays(cfg.timeRange);
        if (d < 2) return [];
        end = today + DAY;
        start = end - Math.min(d === Infinity ? 365 : d, 365) * DAY - DAY;
    }
    const span = Math.round((end - start) / DAY);
    if (span < 2) return [];
    const step = (span > 62 ? 7 : 1) * DAY;
    const out = [];
    for (let e = end; e > start && out.length < 120; e -= step) out.push([Math.max(start, e - step), e]);
    return out;
}

function toRecord(it, ctx, cfg, fetchedAt) {
    return {
        ok: true,
        query: ctx.query ?? null,
        topic: ctx.topic ?? null,
        position: it.position,
        title: it.title,
        fullTitle: it.fullTitle,
        source: it.source,
        sourceUrl: it.sourceUrl,
        domain: it.domain,
        publisher: it.source,
        publisherUrl: it.sourceUrl,
        publishedAt: it.publishedAt,
        pubDate: it.pubDate,
        googleNewsUrl: it.googleNewsUrl,
        link: it.googleNewsUrl,
        guid: it.guid,
        snippet: it.snippet,
        description: it.snippet,
        relatedArticles: cfg.includeRelated ? (it.relatedArticles || []) : [],
        country: cfg.country,
        language: cfg.language,
        edition: ctx.edition,
        timeRange: ctx.timeRange,
        fetchedAt,
    };
}

function kvKey(s) {
    return `seen-${String(s).replace(/[^a-zA-Z0-9!\-_.'()]/g, '_').slice(0, 240)}`;
}

export async function runScraper(input, deps) {
    const now = deps.now || (() => Date.now());
    const log = deps.log || { info() {}, warning() {}, debug() {} };
    const cfg = normalizeInput(input, now());
    const setStatus = async (m, o) => { try { await deps.setStatus?.(String(m).slice(0, 900), o); } catch { /* ignore */ } };
    const budgetLeft = () => { try { const b = deps.budget?.([EVENT]); return b == null ? Infinity : b; } catch { return Infinity; } };

    let total = 0;
    let stopped = false;
    let stopReason = '';
    let workingEdition = null;
    const targets = [
        ...cfg.queries.map((q) => ({ query: q })),
        ...cfg.topics.map((t) => ({ topic: t })),
    ];
    let failedTargets = 0;

    const fetchFeed = async (makeUrl) => {
        const eds = workingEdition ? [workingEdition, ...cfg.editions.filter((e) => e !== workingEdition)] : cfg.editions;
        let lastStatus = 0;
        for (const ed of eds) {
            const url = makeUrl(ed);
            if (!url) return { error: 'bad-url' };
            const res = await deps.http.get(url);
            lastStatus = res?.status ?? 0;
            if (lastStatus !== 200) continue;
            let parsed;
            try { parsed = parseRss(res.body || ''); } catch { parsed = { items: [] }; }
            if (parsed.items.length || workingEdition === ed) {
                if (parsed.items.length) workingEdition = ed;
                return { items: parsed.items, edition: ed };
            }
            // 0 items: maybe the edition is wrong; if the edition is already known good, it's just empty
        }
        return lastStatus === 200 ? { items: [], edition: workingEdition || cfg.editions[0] } : { error: `HTTP ${lastStatus}` };
    };

    const emit = async (items, ctx, seenGuids, state) => {
        const fresh = [];
        for (const it of items) {
            if (state.count >= cfg.maxItems) break;
            const key = it.guid || it.googleNewsUrl || it.fullTitle;
            if (seenGuids.has(key)) continue;
            seenGuids.add(key);
            if (state.prevSeen && state.prevSeen.has(key)) continue;
            state.newKeys.push(key);
            fresh.push(it);
            state.count++;
        }
        if (!fresh.length) return;
        let allowed = budgetLeft();
        if (allowed <= 0) { state.newKeys.length -= fresh.length; stopped = true; stopReason = 'Max charge budget reached.'; return; }
        const batch = fresh.slice(0, Number.isFinite(allowed) ? allowed : fresh.length);
        if (batch.length < fresh.length) state.newKeys.length -= fresh.length - batch.length; // unsaved items stay "new"

        const fetchedAt = new Date(now()).toISOString();
        const recs = batch.map((it, i) => toRecord({ ...it, position: state.pos + i + 1 }, { ...ctx, edition: state.edition }, cfg, fetchedAt));
        state.pos += recs.length;
        await deps.pushData(recs);
        total += recs.length;
        let r;
        try { r = await deps.charge(EVENT, recs.length); } catch (e) { log.warning?.(`charge failed: ${e.message}`); }
        if (r?.eventChargeLimitReached || batch.length < fresh.length) { stopped = true; stopReason = 'Max charge budget reached.'; }
    };

    const runTarget = async (t) => {
        if (stopped) return;
        const label = t.query != null ? `"${t.query}"` : `topic ${t.topic}`;
        const state = { count: 0, pos: 0, newKeys: [], prevSeen: null, edition: null };
        const seen = new Set();
        const storeKey = kvKey(`${t.query ?? `topic:${t.topic}`}|${cfg.editions[0].ceid}`);
        if (cfg.onlyNew && deps.kv) {
            try { state.prevSeen = new Set((await deps.kv.get(storeKey)) || []); } catch { state.prevSeen = new Set(); }
        }
        const ctx = { query: t.query ?? null, topic: t.topic ?? null };
        try {
            if (t.topic != null) {
                if (!buildTopicUrl(t.topic, cfg.editions[0])) throw new UserInputError(`Unknown topic "${t.topic}". Use ${SECTIONS.join(', ')}, TOP or a Google News topic ID/URL.`);
                const r = await fetchFeed((ed) => buildTopicUrl(t.topic, ed));
                if (r.error) { failedTargets++; log.warning?.(`${label}: ${r.error}`); return; }
                state.edition = r.edition.ceid;
                ctx.timeRange = null;
                await emit(r.items, ctx, seen, state);
            } else {
                const q0 = dateQuery(t.query, cfg);
                ctx.timeRange = cfg.fromMs != null || cfg.toMs != null ? 'custom' : cfg.timeRange;
                const r = await fetchFeed((ed) => buildSearchUrl(q0, ed));
                if (r.error) { failedTargets++; log.warning?.(`${label}: ${r.error}`); return; }
                state.edition = r.edition.ceid;
                await emit(r.items, ctx, seen, state);
                // Feed caps at ~100 items: walk day/week windows to go deeper.
                if (!stopped && cfg.splitByDay && r.items.length >= 90 && state.count < cfg.maxItems) {
                    const wins = windowsFor(t.query, cfg, now());
                    let emptyRun = 0;
                    for (const [a, b] of wins) {
                        if (stopped || state.count >= cfg.maxItems) break;
                        await setStatus(`${label}: ${state.count}/${cfg.maxItems} articles, window ${ymd(a)}..${ymd(b)}`);
                        const before = state.count;
                        const rw = await fetchFeed((ed) => buildSearchUrl(`${t.query} after:${ymd(a)} before:${ymd(b)}`, ed));
                        if (rw.error) { log.warning?.(`${label} window ${ymd(a)}: ${rw.error}`); continue; }
                        await emit(rw.items, ctx, seen, state);
                        emptyRun = state.count === before ? emptyRun + 1 : 0;
                        if (emptyRun >= 14) break; // nothing older is turning up
                    }
                }
            }
        } finally {
            if (cfg.onlyNew && deps.kv && state.newKeys.length) {
                const merged = [...state.newKeys, ...(state.prevSeen ? [...state.prevSeen] : [])].slice(0, 5000);
                try { await deps.kv.set(storeKey, merged); } catch (e) { log.warning?.(`KV save failed: ${e.message}`); }
            }
        }
        log.info?.(`${label}: ${state.count} articles`);
        await setStatus(`${label}: ${state.count} articles (total ${total})`);
    };

    await pool(targets, cfg.concurrency, runTarget);

    const message = stopped
        ? `Stopped: ${stopReason} Saved ${total} articles.`
        : `Done: ${total} articles from ${targets.length - failedTargets}/${targets.length} searches.`;
    await setStatus(message, { terminal: true });
    return { total, failedTargets, targets: targets.length, stopped, message, edition: workingEdition?.ceid ?? null };
}
