import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRss } from '../src/parse.js';
import { normalizeTimeRange, resolveEdition, buildTopicUrl, normalizeInput, UserInputError } from '../src/scraper.js';

const xml = readFileSync(new URL('./fixtures/gn.xml', import.meta.url), 'utf8');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('time ranges', () => {
    const cases = { '2w': '14d', '6m': '180d', '12m': '1y', '48h': '2d', all: 'all', '24h': '1d', '1h': '1h', '7d': '7d' };
    for (const [k, v] of Object.entries(cases)) assert.equal(normalizeTimeRange(k), v, k);
    assert.equal(normalizeTimeRange(''), null);
    assert.throws(() => normalizeTimeRange('banana'), UserInputError);
});

t('editions', () => {
    assert.equal(resolveEdition('AR', 'es')[0].hl, 'es-419');
    assert.equal(resolveEdition('ES', 'es')[0].hl, 'es');
    assert.equal(resolveEdition('US', 'en')[0].hl, 'en-US');
    assert.equal(resolveEdition('BR', 'pt')[0].ceid, 'BR:pt-419');
});

t('topic urls', () => {
    const ed = resolveEdition('US', 'en')[0];
    assert.match(buildTopicUrl('business', ed), /\/rss\/headlines\/section\/topic\/BUSINESS\?/);
    assert.match(buildTopicUrl('TOP', ed), /^https:\/\/news\.google\.com\/rss\?hl=/);
    assert.match(buildTopicUrl('CAAqJggKIiBDQkFTRWdvSUwyMHZNRGx6TVdZU0FtVnVHZ0pWVXlnQVAB', ed), /\/rss\/topics\/CAAq/);
    assert.match(buildTopicUrl('https://news.google.com/topics/CAAqJggKIiBDQkFT?hl=en', ed), /\/rss\/topics\/CAAqJggKIiBDQkFT\?/);
    assert.equal(buildTopicUrl('xx', ed), null);
});

t('input shape A (query/language/dates)', () => {
    const now = Date.parse('2026-12-08T12:00:00Z');
    const c = normalizeInput({ query: 'tesla', topics: ['BUSINESS'], language: 'GB:en', maxItems: 40, dateFrom: '2026-12-01', dateTo: '2026-12-05' }, now);
    assert.deepEqual(c.queries, ['tesla']);
    assert.deepEqual(c.topics, ['BUSINESS']);
    assert.equal(c.maxItems, 40);
    assert.equal(c.country, 'GB');
    assert.equal(c.timeRange, null);
    assert.ok(c.fromMs < c.toMs);
    assert.throws(() => normalizeInput({ query: 'x', dateFrom: '2026-12-05', dateTo: '2026-12-01' }, now), UserInputError);
});

t('input shape B (keywords/region_language/timeframe)', () => {
    const c = normalizeInput({ keywords: ['openai', 'nvidia'], maxArticles: 150, timeframe: '1m', region_language: 'AR:es' });
    assert.deepEqual(c.queries, ['openai', 'nvidia']);
    assert.equal(c.maxItems, 150);
    assert.equal(c.timeRange, '30d');
    assert.equal(c.editions[0].hl, 'es-419');
});

t('defaults', () => {
    const c = normalizeInput({});
    assert.deepEqual(c.queries, ['artificial intelligence']);
    assert.equal(c.maxItems, 25);
    assert.equal(c.timeRange, '7d');
    assert.equal(normalizeInput({ maxItems: 999999 }).maxItems, 5000);
});

t('parse fixture', () => {
    const { items } = parseRss(xml);
    assert.equal(items.length, 102);
    for (const f of ['title', 'source', 'googleNewsUrl', 'publishedAt', 'guid']) {
        const filled = items.filter((i) => i[f]).length / items.length;
        assert.ok(filled >= 0.95, `${f} filled ${filled}`);
    }
    assert.ok(!items[0].title.endsWith(` - ${items[0].source}`));
});

console.log(`offline: ${n} groups passed`);
