import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    extractVideoId, classifyListUrl, decodeEntities, parseTimedText, toLeaderSegments,
    toSrt, toVtt, toFullText, selectTrack,
} from '../src/yt.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const xml = readFileSync(new URL('./fixtures/tt_IELMSD2kdmk.xml', import.meta.url), 'utf8');

t('parseTimedText format 3', () => {
    const s = parseTimedText(xml);
    assert.deepEqual(s[0], { startMs: 320, durMs: 4080, text: 'Apache spark an open- Source data' });
    assert.ok(!s.some((x) => x.startMs === 2470));
    assert.ok(s.length > 30);
    assert.ok(s.every((x) => x.text && x.text === x.text.trim()));
});

t('parseTimedText legacy format', () => {
    const s = parseTimedText('<transcript><text start="1.5" dur="2">a &amp;amp; b</text><text start="4" dur="1">  </text></transcript>');
    assert.deepEqual(s, [{ startMs: 1500, durMs: 2000, text: 'a & b' }]);
});

t('toLeaderSegments', () => {
    const l = toLeaderSegments([{ startMs: 320, durMs: 4080, text: 'x' }]);
    assert.deepEqual(l, [{ start: '0.320', dur: '4.080', text: 'x' }]);
});

t('decodeEntities', () => {
    assert.equal(decodeEntities('&#39;a&#x27; &quot;b&quot; &lt;c&gt; &amp;lt;'), `'a' "b" <c> &lt;`);
});

t('extractVideoId', () => {
    const id = 'dQw4w9WgXcQ';
    for (const u of [id, `https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?t=3`, `https://m.youtube.com/watch?v=${id}&list=PLx`,
        `https://music.youtube.com/watch?v=${id}`, `https://www.youtube.com/shorts/${id}`, `https://www.youtube.com/embed/${id}`,
        `https://www.youtube-nocookie.com/embed/${id}`, `https://www.youtube.com/live/${id}`, `youtube.com/watch?v=${id}`]) {
        assert.equal(extractVideoId(u), id, u);
    }
    assert.equal(extractVideoId('https://vimeo.com/123'), null);
    assert.equal(extractVideoId('https://www.youtube.com/@fireship'), null);
    assert.equal(extractVideoId('hello'), null);
});

t('classifyListUrl', () => {
    assert.deepEqual(classifyListUrl('https://www.youtube.com/playlist?list=PLabcdefghijk'), { type: 'playlist', value: 'PLabcdefghijk' });
    assert.equal(classifyListUrl('https://www.youtube.com/channel/UCsBjURrPoezykLs9EqgamOA').type, 'channel');
    assert.equal(classifyListUrl('https://www.youtube.com/channel/UCsBjURrPoezykLs9EqgamOA').value, 'UCsBjURrPoezykLs9EqgamOA');
    assert.deepEqual(classifyListUrl('https://www.youtube.com/@Fireship/videos'), { type: 'handle', value: '@Fireship' });
    assert.equal(classifyListUrl('https://www.youtube.com/c/Fireship').value, 'c/Fireship');
    assert.equal(classifyListUrl('https://www.youtube.com/user/foo').value, 'user/foo');
    assert.equal(classifyListUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabcdefghijk'), null);
    assert.equal(classifyListUrl('https://example.com/@x'), null);
});

const tr = (code, kind, extra = {}) => ({ languageCode: code, kind, baseUrl: `https://x/tt?lang=${code}`, isTranslatable: true, ...extra });

t('selectTrack exact + manual preference', () => {
    const tracks = [tr('en', 'asr'), tr('en', undefined), tr('es', 'asr')];
    assert.equal(selectTrack(tracks, 'en').track, tracks[1]);
    assert.equal(selectTrack(tracks, 'en', { preferManual: false }).track.languageCode, 'en');
    assert.equal(selectTrack(tracks, 'es').track, tracks[2]);
});

t('selectTrack prefix + alias', () => {
    assert.equal(selectTrack([tr('en-US', 'asr')], 'en').track.languageCode, 'en-US');
    assert.equal(selectTrack([tr('iw', undefined)], 'he').track.languageCode, 'iw');
});

t('selectTrack translate / fallback / null', () => {
    const tracks = [tr('en', 'asr')];
    const s = selectTrack(tracks, 'de');
    assert.equal(s.translateTo, 'de');
    assert.equal(s.matched, 'translate');
    assert.equal(s.fallback, tracks[0]);
    const f = selectTrack(tracks, 'de', { allowTranslation: false });
    assert.equal(f.translateTo, null);
    assert.equal(f.matched, 'fallback');
    assert.equal(selectTrack(tracks, 'de', { allowTranslation: false, fallbackToAnyLanguage: false }), null);
    assert.equal(selectTrack([], 'en'), null);
});

t('toSrt / toVtt', () => {
    const segs = [{ startMs: 0, durMs: 5000, text: 'a' }, { startMs: 3000, durMs: 2000, text: 'b' }, { startMs: 3661001, durMs: 0, text: 'c' }];
    const srt = toSrt(segs);
    assert.ok(srt.startsWith('1\n00:00:00,000 --> 00:00:03,000\na\n'), srt);
    assert.ok(srt.includes('2\n00:00:03,000 --> 00:00:05,000\nb\n'));
    assert.ok(srt.includes('3\n01:01:01,001 --> 01:01:03,001\nc\n'));
    const vtt = toVtt(segs);
    assert.ok(vtt.startsWith('WEBVTT\n\n00:00:00.000 --> 00:00:03.000\na\n'), vtt);
});

t('toFullText', () => {
    assert.equal(toFullText([{ text: 'a  b' }, { text: 'c' }]), 'a b c');
});

console.log(`offline: ${n} passed`);
