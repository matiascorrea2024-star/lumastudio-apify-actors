import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runScraper, UserInputError } from '../src/scraper.js';

const xml = readFileSync(new URL('./fixtures/gn.xml', import.meta.url), 'utf8');
const EMPTY = '<?xml version="1.0"?><rss version="2.0"><channel><title>x</title></channel></rss>';
const NOW = Date.parse('2026-12-08T12:00:00Z');

function mk({ body = () => xml, budget = null, kv = null } = {}) {
    const d = { reqs: [], recs: [], charged: 0 };
    d.deps = {
        http: { get: async (url) => { d.reqs.push(url); return { status: 200, body: body(url) }; } },
        pushData: async (r) => { d.recs.push(...r); },
        charge: async (_e, k) => { d.charged += k; return { eventChargeLimitReached: false }; },
        budget: budget ? () => budget(d) : undefined,
        kv,
        now: () => NOW,
    };
    return d;
}
let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log('ok -', name); };

await t('basic run: charges == records', async () => {
    const d = mk();
    const r = await runScraper({ query: 'tesla', maxItems: 50 }, d.deps);
    assert.equal(r.total, 50); assert.equal(d.recs.length, 50); assert.equal(d.charged, 50);
    assert.equal(d.recs[0].position, 1); assert.equal(d.recs[49].position, 50);
    assert.equal(d.recs[0].query, 'tesla'); assert.ok(d.recs[0].title && d.recs[0].link);
    assert.match(d.reqs[0], /when%3A7d/);
});

await t('window split dedupes', async () => {
    const d = mk();
    const r = await runScraper({ query: 'tesla', maxItems: 200, timeframe: '7d' }, d.deps);
    assert.equal(r.total, 102); assert.equal(d.charged, 102);
    assert.equal(new Set(d.recs.map((x) => x.guid)).size, 102);
    assert.equal(d.reqs.length, 1 + 8);
    assert.match(d.reqs[1], /after%3A/);
});

await t('budget stop', async () => {
    const d = mk({ budget: (s) => 10 - s.charged });
    const r = await runScraper({ query: 'tesla', maxItems: 100 }, d.deps);
    assert.equal(d.recs.length, 10); assert.equal(d.charged, 10); assert.ok(r.stopped);
    assert.match(r.message, /^Stopped: /);
});

await t('onlyNew second run returns 0', async () => {
    const store = new Map();
    const kv = { get: async (k) => store.get(k), set: async (k, v) => { store.set(k, v); } };
    const a = mk({ kv });
    await runScraper({ query: 'tesla', maxItems: 30, onlyNew: true }, a.deps);
    assert.equal(a.recs.length, 30);
    const b = mk({ kv });
    await runScraper({ query: 'tesla', maxItems: 30, onlyNew: true }, b.deps);
    assert.equal(b.recs.length, 30, 'next 30 unseen items');
    assert.ok(!b.recs.some((x) => a.recs.find((y) => y.guid === x.guid)));
    const c = mk({ kv });
    await runScraper({ query: 'tesla', maxItems: 500, onlyNew: true, splitByDay: false }, c.deps);
    assert.equal(c.recs.length, 102 - 60);
    const e = mk({ kv });
    await runScraper({ query: 'tesla', maxItems: 500, onlyNew: true, splitByDay: false }, e.deps);
    assert.equal(e.recs.length, 0);
});

await t('topics', async () => {
    const d = mk();
    const r = await runScraper({ topics: ['BUSINESS', 'TOP'], region_language: 'GB:en', maxItems: 20 }, d.deps);
    assert.equal(r.total, 40);
    assert.match(d.reqs.join(' '), /section\/topic\/BUSINESS/);
    assert.ok(d.recs.every((x) => x.topic && x.query == null));
});

await t('edition fallback', async () => {
    const d = mk({ body: (u) => (u.includes('hl=en-US') ? EMPTY : xml) });
    const r = await runScraper({ query: 'tesla', maxItems: 5 }, d.deps);
    assert.equal(r.total, 5); assert.match(d.reqs[1], /hl=en&/);
});

await t('unknown topic rejects', async () => {
    const d = mk();
    await assert.rejects(runScraper({ topics: ['xx'] }, d.deps), UserInputError);
});

await t('http errors -> failed target, no crash', async () => {
    const d = mk();
    d.deps.http.get = async () => ({ status: 503, body: '' });
    const r = await runScraper({ queries: ['a', 'b'] }, d.deps);
    assert.equal(r.failedTargets, 2); assert.equal(r.total, 0);
});

console.log(`e2e: ${n} groups passed`);
