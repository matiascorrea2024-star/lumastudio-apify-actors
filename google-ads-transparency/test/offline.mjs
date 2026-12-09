// Offline unit tests: parsers and input handling, using recorded fixtures only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as P from '../src/parse.js';
import * as S from '../src/scraper.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const json = (f) => JSON.parse(fs.readFileSync(path.join(dir, 'fixtures', f), 'utf8'));
const text = (f) => fs.readFileSync(path.join(dir, 'fixtures', f), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
    try { fn(); passed++; } catch (e) { failures.push(`${name}: ${e.message}`); }
}

// ---------- parse.js ----------
test('parseRpc strips the XSSI prefix', () => {
    assert.deepEqual(P.parseRpc(")]}'\n{\"1\":2}"), { 1: 2 });
    assert.equal(P.parseRpc('not json'), null);
});

test('parseSuggestions', () => {
    const s = P.parseSuggestions(json('sugg.json'));
    assert.equal(s.advertisers.length, 8);
    assert.deepEqual(s.advertisers[0], {
        advertiserId: 'AR06641858037806006273', name: 'Nike', countryCode: 'KE',
        approxAdCountLow: 1, approxAdCountHigh: 1,
    });
    assert.deepEqual(s.domains, ['nike.com']);
});

test('parseCreativesPage + parseCreativeItem (domain page)', () => {
    const pg = P.parseCreativesPage(json('dom1.json'));
    assert.equal(pg.items.length, 40);
    assert.ok(pg.nextToken, 'dom1 has a next page token');
    const ad = P.parseCreativeItem(pg.items[0], 'US');
    assert.equal(ad.creativeId, 'CR16952128594669207553');
    assert.equal(ad.advertiserId, 'AR01437837420136497153');
    assert.equal(ad.domain, 'nike.com');
    assert.equal(ad.imageUrl, 'https://tpc.googlesyndication.com/archive/simgad/14083989430340448776');
    assert.equal(ad.width, 364);
    assert.equal(ad.height, 326);
    assert.equal(ad.firstShown, '2025-01-08T01:36:25.000Z');
    assert.equal(ad.shownForDays, 701);
    assert.equal(ad.adUrl, 'https://adstransparency.google.com/advertiser/AR01437837420136497153/creative/CR16952128594669207553?region=US');
    const ids = new Set(pg.items.map((it) => P.parseCreativeItem(it, 'US').creativeId));
    assert.equal(ids.size, 40, 'all creative ids parse and are unique');
});

test('parseCreativesPage (advertiser page, last page)', () => {
    const pg = P.parseCreativesPage(json('adv.json'));
    assert.equal(pg.items.length, 1);
    assert.equal(pg.nextToken, null);
    const ad = P.parseCreativeItem(pg.items[0], 'US');
    assert.equal(ad.creativeId, 'CR01337117954554200065');
    assert.equal(ad.format, 'VIDEO');
    assert.equal(ad.advertiserName, 'Nike');
    assert.ok(ad._contentJsUrl && ad._contentJsUrl.includes('content.js'));
});

test('parseCreativeDetail', () => {
    const d = P.parseCreativeDetail(json('detail.json'));
    assert.equal(d.creativeId, 'CR16952128594669207553');
    assert.equal(d.lastShown, '2026-12-08T14:34:31.000Z');
    assert.equal(d.variationCount, 2);
    assert.equal(d.variations.length, 2);
    assert.equal(d.variations[1].width, 348);
    assert.equal(d.regionsShown[0].region, 'JP'); assert.equal(d.regionsShown[0].lastShownDate, '2026-12-08');
});

test('parseCreativeDetail EU (DSA) impressions and platforms', () => {
    const d = P.parseCreativeDetail(json('detail_eu.json'));
    assert.equal(d.creativeId, 'CR16881002149541052417');
    assert.equal(d.impressionsMin, 5000); assert.equal(d.impressionsMax, 6000);
    assert.deepEqual(d.platforms, ['SEARCH', 'SHOPPING', 'YOUTUBE']);
    assert.deepEqual(d.platformImpressions[1], { platform: 'SHOPPING', impressionsMin: 0, impressionsMax: 1000 });
    assert.equal(d.firstShownOnOrBefore, '2024-06-11');
    const r = d.regionsShown[0];
    assert.equal(r.region, 'DE'); assert.equal(r.firstShownDate, '2024-06-11'); assert.equal(r.lastShownDate, '2026-12-08');
    assert.equal(r.impressionsMax, 6000); assert.equal(r.platformImpressions.length, 3);
    assert.equal(d.audienceSelection.demographicInfo.included, true);
    assert.equal(d.audienceSelection.geographicLocations.excluded, true);
});

test('parseContentJs video and failed render', () => {
    const v = P.parseContentJs(text('c1.js'), 'VIDEO');
    assert.equal(v.youtubeVideoId, 'ricYO0tDy7o');
    assert.equal(v.youtubeUrl, 'https://www.youtube.com/watch?v=ricYO0tDy7o');
    assert.equal(v.thumbnailUrl, 'https://i.ytimg.com/vi/ricYO0tDy7o/hqdefault.jpg');
    assert.equal(v.renderFailed, false);
    const f = P.parseContentJs(text('c0.js'), 'IMAGE');
    assert.equal(f.renderFailed, true);
    assert.ok(f.conditionNames.includes('UNABLE_TO_RENDER_PREVIEW'));
});

test('parseTextAd', () => {
    const html = '<div class="x"><div role="heading" aria-level="3">Best Running Shoes</div>'
        + '<div data-highlight-id-inside="36">Free shipping on all orders</div>'
        + '<span class="display-url">www.example.com/shoes</span></div>';
    const t = P.parseTextAd(html);
    assert.equal(t.adHeadline, 'Best Running Shoes');
    assert.equal(t.adDescription, 'Free shipping on all orders');
    assert.equal(t.adDisplayUrl, 'www.example.com/shoes');
    assert.equal(t.adTextKind, 'search');
    assert.ok(t.adTextLines.every(Boolean), 'no null lines');
    const dyn = P.parseTextAd('<div aria-level="3">Headline dynamically generated</div>');
    assert.equal(dyn.adHeadlineDynamic, true);
    assert.equal(dyn.adHeadline, null);
    assert.equal(P.parseTextAd('<div>nothing</div>'), null);
});

test('resolveRegion', () => {
    assert.deepEqual(P.resolveRegion('US'), { code: 'US', rpcValue: 2840 });
    assert.deepEqual(P.resolveRegion('germany'), { code: 'DE', rpcValue: 2276 });
    for (const a of ['anywhere', 'global', '', undefined]) assert.equal(P.resolveRegion(a).code, 'ANYWHERE');
    assert.equal(P.resolveRegion('xx'), null);
});

test('parseTransparencyUrl', () => {
    assert.deepEqual(
        P.parseTransparencyUrl('https://adstransparency.google.com/advertiser/AR06641858037806006273/creative/CR01337117954554200065?region=GB'),
        { type: 'creative', advertiserId: 'AR06641858037806006273', creativeId: 'CR01337117954554200065', region: 'GB' },
    );
    const a = P.parseTransparencyUrl('https://adstransparency.google.com/advertiser/AR06641858037806006273');
    assert.equal(a.type, 'advertiser');
    assert.equal(a.value, 'AR06641858037806006273');
    assert.equal(P.parseTransparencyUrl('https://adstransparency.google.com/?region=US&domain=nike.com').value, 'nike.com');
    assert.equal(P.parseTransparencyUrl('https://www.nike.com/').type, 'domain');
});

test('domain helpers', () => {
    assert.ok(P.looksLikeDomain('nike.com'));
    assert.ok(!P.looksLikeDomain('Nike Inc'));
    assert.equal(P.normalizeDomain('https://WWW.Nike.com/us/'), 'nike.com');
});

// ---------- scraper.js input handling ----------
test('classifyTarget', () => {
    assert.equal(S.classifyTarget('  '), null);
    assert.equal(S.classifyTarget('ar06641858037806006273').value, 'AR06641858037806006273');
    assert.equal(S.classifyTarget('ar06641858037806006273').type, 'advertiser');
    assert.equal(S.classifyTarget('CR01337117954554200065').type, 'invalid');
    assert.equal(S.classifyTarget('nike.com').type, 'domain');
    assert.equal(S.classifyTarget('Nike').type, 'name');
    assert.equal(S.classifyTarget('nike', 'domains').type, 'domain');
    assert.equal(S.classifyTarget('adstransparency.google.com/advertiser/AR06641858037806006273').type, 'advertiser');
});

test('collectTargets dedupes and reports invalid', () => {
    const { targets, invalid } = S.collectTargets({
        queries: ['nike.com', 'NIKE.COM', 'Nike', 'CR01337117954554200065'],
        domains: ['nike.com'],
        advertiserIds: ['AR06641858037806006273'],
        startUrls: [{ url: 'https://adstransparency.google.com/advertiser/AR06641858037806006273' }],
        urlsFromFile: 'adidas.com\nadidas.com,puma.com',
    });
    const keys = targets.map((t) => `${t.type}:${String(t.value || t.advertiserId).toLowerCase()}`);
    assert.deepEqual(keys.sort(), ['advertiser:ar06641858037806006273', 'domain:adidas.com', 'domain:nike.com', 'domain:puma.com', 'name:nike'].sort());
    assert.deepEqual(invalid, ['CR01337117954554200065']);
});

test('parseDateInput + resolveDates', () => {
    const now = Date.parse('2026-12-08T12:00:00Z');
    assert.equal(S.parseDateInput('', now), null);
    assert.equal(S.parseDateInput('2026-11-01', now), Date.parse('2026-11-01T00:00:00Z'));
    assert.equal(S.parseDateInput('2026-11-01', now, true), Date.parse('2026-11-02T00:00:00Z') - 1);
    assert.equal(S.parseDateInput('today', now), Date.parse('2026-12-08T00:00:00Z'));
    assert.equal(S.parseDateInput('7 days', now), Date.parse('2026-12-01T00:00:00Z'));
    assert.ok(Number.isNaN(S.parseDateInput('garbage', now)));
    assert.throws(() => S.resolveDates('garbage', null, now), /Invalid startDate/);
    assert.throws(() => S.resolveDates('2026-12-05', '2026-12-01', now), /after endDate/);
    const r = S.resolveDates('2020-01-01', null, now);
    assert.equal(r.clamped, true);
    assert.equal(r.start, Date.parse('2025-12-08T00:00:00Z'));
    assert.equal(S.resolveDates('2024-01-01', '2024-02-01', now).outOfWindow, true);
    assert.equal(S.resolveDates(null, null, now).active, false);
});

test('creativesBody keys', () => {
    const b = S.creativesBody({ advertiserId: 'AR1', regionRpc: 2840, formatCode: 2, platformCodes: [5], token: 'T' });
    assert.equal(b['2'], 40);
    assert.deepEqual(b['3']['13'], { 1: ['AR1'] });
    assert.deepEqual(b['3']['8'], [2840]);
    assert.equal(b['3']['4'], 2);
    assert.deepEqual(b['3']['14'], [5]);
    assert.equal(b['4'], 'T');
    assert.deepEqual(b['7'], { 1: 1 });
    const d = S.creativesBody({ domain: 'nike.com' });
    assert.deepEqual(d['3']['12'], { 1: 'nike.com', 2: true });
    assert.equal(d['3']['13'], undefined);
    assert.equal(d['4'], undefined);
});

test('normalizeInput defaults and clamping', () => {
    const n = S.normalizeInput({});
    assert.equal(n.resultType, 'ads');
    assert.equal(n.region, 'US');
    assert.equal(n.maxAdsPerSearch, 100);
    assert.equal(n.includeDetails, false);
    assert.equal(n.resolveVideoIds, true);
    const c = S.normalizeInput({ maxAdsPerSearch: 999999, detailConcurrency: 0, platforms: ['youtube', 'YOUTUBE', 'bogus'], adFormat: 'weird', resultType: 'advertisers' });
    assert.equal(c.maxAdsPerSearch, 50000);
    assert.equal(c.detailConcurrency, 1);
    assert.deepEqual(c.platforms, ['YOUTUBE']);
    assert.equal(c.adFormat, 'ALL');
    assert.equal(c.resultType, 'advertisers');
});

if (failures.length) {
    console.error(`offline: ${passed} passed, ${failures.length} FAILED`);
    for (const f of failures) console.error('  ✗ ' + f);
    process.exit(1);
}
console.log(`offline: ${passed} passed`);
