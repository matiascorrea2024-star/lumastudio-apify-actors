// End-to-end tests: runScraper with a simulated HTTP layer that serves the recorded fixtures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../src/scraper.js';

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const j = (f) => JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));
const NOW = Date.parse('2026-12-08T12:00:00Z');

function makeDeps(opts = {}) {
    const calls = [];
    const pushed = [];
    const charges = {};
    const http = {
        async rpc(svc, m, body) {
            calls.push({ m, body });
            if (opts.throwAll) throw new Error('socket hang up');
            if (m === 'SearchSuggestions') return { status: 200, json: opts.noSugg ? {} : j('sugg.json') };
            if (m === 'SearchCreatives') {
                if (opts.platform400 && body['3']['14']) return { status: 400, json: null };
                if (body['3']['13']) return { status: 200, json: j('adv.json') };
                if (body['4'] && !opts.repeatToken) return { status: 200, json: {} };
                return { status: 200, json: j('dom1.json') };
            }
            if (m === 'GetCreativeById') return { status: 200, json: j('detail.json') };
            return { status: 404, json: null };
        },
        async get() { return fs.readFileSync(path.join(FIX, 'c1.js'), 'utf8'); },
    };
    const deps = {
        http,
        pushData: async (r) => { pushed.push(...r); },
        charge: async (e, n) => {
            charges[e] = (charges[e] || 0) + n;
            return { eventChargeLimitReached: false };
        },
        now: () => NOW,
    };
    if (opts.budget != null) {
        let left = opts.budget;
        deps.budget = () => left;
        const base = deps.charge;
        deps.charge = async (e, n) => { if (e === 'ad') left -= n; return base(e, n); };
    }
    if (opts.kv) deps.kv = opts.kv;
    return { deps, calls, pushed, charges };
}

const passed = [];
const failures = [];
async function test(name, fn) {
    try { await fn(); passed.push(name); } catch (e) { failures.push(name); console.error(`FAIL ${name}\n  ${e.stack}`); }
}

await test('ads: charges match records, no duplicates', async () => {
    const { deps, pushed, charges } = makeDeps();
    const res = await S.runScraper({ queries: ['nike.com', 'AR06641858037806006273'], maxAdsPerSearch: 50, includeDetails: true }, deps);
    assert.ok(pushed.length > 1);
    assert.equal(charges.ad, pushed.length);
    assert.equal(charges.detail, res.detail);
    assert.equal(res.ads, pushed.length);
    const keys = pushed.map((r) => `${r.creativeId}|${r.region}`);
    assert.equal(new Set(keys).size, keys.length);
    for (const r of pushed) assert.ok(r.advertiserId && r.creativeId && r.adUrl);
});

await test('ads: maxAdsPerSearch caps each target', async () => {
    const { deps, pushed, charges } = makeDeps();
    await S.runScraper({ queries: ['nike.com'], maxAdsPerSearch: 7 }, deps);
    assert.equal(pushed.length, 7);
    assert.equal(charges.ad, 7);
    assert.equal(charges.detail, undefined);
});

await test('budget: stops at the max charge and says why', async () => {
    const { deps, pushed, charges } = makeDeps({ budget: 5 });
    const res = await S.runScraper({ queries: ['nike.com'], maxAdsPerSearch: 50 }, deps);
    assert.equal(pushed.length, 5);
    assert.equal(charges.ad, 5);
    assert.match(res.stopReason || '', /maximum charge/);
});

await test('onlyNewAds: second run returns nothing new', async () => {
    const store = new Map();
    const kv = { async get(k) { return store.get(k) ?? null; }, async set(k, v) { store.set(k, v); } };
    const a = makeDeps({ kv });
    await S.runScraper({ queries: ['nike.com'], maxAdsPerSearch: 50, onlyNewAds: true }, a.deps);
    assert.ok(a.pushed.length > 0);
    assert.equal(store.size, 1);
    const b = makeDeps({ kv });
    const res = await S.runScraper({ queries: ['nike.com'], maxAdsPerSearch: 50, onlyNewAds: true }, b.deps);
    assert.equal(b.pushed.length, 0);
    assert.equal(b.charges.ad ?? 0, 0);
    assert.ok(res.notes.some((n) => /no new ads/.test(n)));
});

await test('advertisers mode: by name, website and id', async () => {
    for (const [q, via] of [['nike', 'advertiser name'], ['nike.com', 'website'], ['AR06641858037806006273', 'advertiser id']]) {
        const { deps, pushed, charges } = makeDeps();
        await S.runScraper({ queries: [q], resultType: 'advertisers', maxAdvertisersPerQuery: 3 }, deps);
        assert.ok(pushed.length >= 1 && pushed.length <= 3, `${q}: ${pushed.length}`);
        assert.equal(charges.advertiser, pushed.length);
        assert.equal(charges.ad, undefined);
        assert.ok(pushed.every((r) => r.matchedVia === via), `${q}: ${pushed.map((r) => r.matchedVia)}`);
        const keys = pushed.map((r) => `${r.advertiserId}|${r.region}`);
        assert.equal(new Set(keys).size, keys.length);
    }
});

await test('input errors: empty, bad region, bad date', async () => {
    await assert.rejects(S.runScraper({ queries: [] }, makeDeps().deps), S.UserInputError);
    await assert.rejects(S.runScraper({ queries: ['nike.com'], region: 'ZZ' }, makeDeps().deps), S.UserInputError);
    await assert.rejects(S.runScraper({ queries: ['nike.com'], startDate: 'not-a-date' }, makeDeps().deps), S.UserInputError);
});

await test('out of window: no calls, no charges', async () => {
    const { deps, calls, charges } = makeDeps();
    const res = await S.runScraper({ queries: ['nike.com'], startDate: '2024-01-01', endDate: '2024-02-01' }, deps);
    assert.equal(res.outOfWindow, true);
    assert.equal(calls.length, 0);
    assert.deepEqual(charges, {});
});

await test('platform filter rejected: falls back with a note', async () => {
    const { deps, pushed } = makeDeps({ platform400: true });
    const res = await S.runScraper({ queries: ['nike.com'], platforms: ['YOUTUBE'], maxAdsPerSearch: 10 }, deps);
    assert.equal(pushed.length, 10);
    assert.ok(res.notes.some((n) => /platform filter/.test(n)));
});

await test('repeated page token does not loop forever', async () => {
    const { deps, calls } = makeDeps({ repeatToken: true });
    await S.runScraper({ queries: ['nike.com'], maxAdsPerSearch: 5000 }, deps);
    assert.ok(calls.filter((c) => c.m === 'SearchCreatives').length <= 10);
});

await test('two failing targets: rate-limit stop reason', async () => {
    const { deps, pushed } = makeDeps({ throwAll: true });
    const res = await S.runScraper({ queries: ['nike.com', 'adidas.com', 'puma.com'] }, deps);
    assert.equal(pushed.length, 0);
    assert.match(res.stopReason || '', /rate limiting/);
});

await test('pool keeps order and limits concurrency', async () => {
    let live = 0;
    let peak = 0;
    const out = await S.pool([5, 1, 4, 2, 3], 2, async (x) => {
        live++; peak = Math.max(peak, live);
        await new Promise((r) => setTimeout(r, x * 3));
        live--;
        return x * 10;
    });
    assert.deepEqual(out, [50, 10, 40, 20, 30]);
    assert.ok(peak <= 2);
});

console.log(`e2e: ${passed.length} passed${failures.length ? `, ${failures.length} failed` : ''}`);
if (failures.length) process.exit(1);
