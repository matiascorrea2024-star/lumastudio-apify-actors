// Core logic. All I/O goes through `deps`:
//   deps.http.get(url, {headers, once}) -> {status, body}
//   deps.http.post(url, jsonBody, {headers}) -> {status, body}
//   deps.pushData(records), deps.charge(event, count), deps.budget([events]) -> number
//   deps.log, deps.setStatus(msg, {terminal})
import {
    extractVideoId, classifyListUrl, parseTimedText, toLeaderSegments, toSrt, toVtt, toFullText,
    selectTrack, trackName, languageName,
} from './yt.js';

export class UserInputError extends Error {
    constructor(m) { super(m); this.isUserInputError = true; }
}

export const EVENT = 'transcript';
const PLAYER_URL = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';

export const CLIENTS = [
    {
        name: 'ANDROID',
        context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 30, hl: 'en' } },
        headers: { 'user-agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip', 'x-youtube-client-name': '3', 'x-youtube-client-version': '20.10.38' },
    },
    {
        name: 'IOS',
        context: { client: { clientName: 'IOS', clientVersion: '20.10.4', deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '18.3.2.22D82', hl: 'en' } },
        headers: { 'user-agent': 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)', 'x-youtube-client-name': '5', 'x-youtube-client-version': '20.10.4' },
    },
];

const BROWSER_HEADERS = {
    'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'accept-language': 'en-US,en;q=0.9',
};

function splitList(v) {
    if (v == null) return [];
    if (Array.isArray(v)) return v.flatMap(splitList);
    if (typeof v === 'object') return splitList(v.url || v.videoUrl || '');
    return String(v).split(/[\n,\s]+/).map((s) => s.trim()).filter(Boolean);
}

export function collectTargets(input) {
    const raw = [...splitList(input.videoUrl), ...splitList(input.videoUrls), ...splitList(input.startUrls), ...splitList(input.urls)];
    const videos = [];
    const lists = [];
    const invalid = [];
    const seen = new Set();
    for (const r of raw) {
        const id = extractVideoId(r);
        if (id) {
            if (!seen.has(id)) { seen.add(id); videos.push({ id, source: r }); }
            continue;
        }
        const l = classifyListUrl(r);
        if (l) lists.push({ ...l, source: r });
        else invalid.push(r);
    }
    return { videos, lists, invalid, seen };
}

function parseFeed(xml) {
    const out = [];
    const re = /<entry>([\s\S]*?)<\/entry>/g;
    let m;
    while ((m = re.exec(xml))) {
        const id = (m[1].match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
        const published = (m[1].match(/<published>([^<]+)<\/published>/) || [])[1];
        if (id) out.push({ id, published });
    }
    return out;
}

async function resolveList(list, deps, max) {
    let feedUrl;
    if (list.type === 'playlist') feedUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(list.value)}`;
    else {
        let channelId = list.type === 'channel' ? list.value : null;
        if (!channelId) {
            const page = await deps.http.get(`https://www.youtube.com/${list.value.split('/').map((s) => encodeURIComponent(s).replace(/^%40/, '@')).join('/')}`, { headers: { ...BROWSER_HEADERS, cookie: 'CONSENT=YES+1; SOCS=CAI' } });
            const b = page.body || '';
            channelId = (b.match(/<meta itemprop="identifier" content="(UC[\w-]{22})"/) || b.match(/"externalId":"(UC[\w-]{22})"/) || b.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) || b.match(/"channelId":"(UC[\w-]{22})"/) || [])[1];
            if (!channelId) throw new Error(`Could not resolve channel ${list.value} (HTTP ${page.status})`);
        }
        feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
    }
    const res = await deps.http.get(feedUrl, { headers: BROWSER_HEADERS });
    if (res.status !== 200) throw new Error(`Feed not available for ${list.source} (HTTP ${res.status})`);
    return parseFeed(res.body).slice(0, max);
}

async function fetchPlayer(videoId, deps) {
    let lastErr = 'No response from YouTube';
    let firstDetails = null;
    for (const c of CLIENTS) {
        const body = { context: c.context, videoId, contentCheckOk: true, racyCheckOk: true };
        const res = await deps.http.post(PLAYER_URL, body, { headers: { ...c.headers, 'content-type': 'application/json', origin: 'https://www.youtube.com' } });
        if (res.status !== 200) { lastErr = `Player HTTP ${res.status}`; continue; }
        let j;
        try { j = JSON.parse(res.body); } catch { lastErr = 'Invalid player response'; continue; }
        const ps = j.playabilityStatus || {};
        firstDetails = firstDetails || j.videoDetails || null;
        const tracks = j.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        if (Array.isArray(tracks) && tracks.length) return { player: j, client: c.name };
        if (ps.status && ps.status !== 'OK') lastErr = `${ps.status}${ps.reason ? `: ${ps.reason}` : ''}`;
        else lastErr = 'NO_TRANSCRIPT: this video has no captions';
    }
    return { error: lastErr, details: firstDetails };
}

function cleanBaseUrl(u) {
    return String(u).replace(/&fmt=[^&]*/g, '');
}

function videoMeta(videoId, d, source) {
    const thumbs = d?.thumbnail?.thumbnails || [];
    const best = thumbs.reduce((a, t) => (!a || (t.width || 0) > (a.width || 0) ? t : a), null);
    const channelId = d?.channelId || null;
    return {
        videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        videoId,
        inputUrl: source,
        title: d?.title || null,
        channelName: d?.author || null,
        channelId,
        channelUrl: channelId ? `https://www.youtube.com/channel/${channelId}` : null,
        durationSeconds: d?.lengthSeconds != null ? Number(d.lengthSeconds) : null,
        viewCount: d?.viewCount != null ? Number(d.viewCount) : null,
        description: d?.shortDescription ?? null,
        keywords: d?.keywords || [],
        thumbnail: best?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        isLive: !!d?.isLiveContent,
    };
}

export async function processVideo(v, input, deps) {
    const target = String(input.targetLanguage || 'en');
    const p = await fetchPlayer(v.id, deps);
    const meta = videoMeta(v.id, p.player?.videoDetails || p.details, v.source);
    if (v.publishedAt) meta.publishedAt = v.publishedAt;
    if (p.error) return { ...meta, status: 'error', error: p.error, data: [] };

    const r = p.player.captions.playerCaptionsTracklistRenderer;
    const tracks = r.captionTracks;
    const available = tracks.map((t) => ({
        code: t.languageCode,
        name: trackName(t) || languageName(t.languageCode),
        isAutoGenerated: t.kind === 'asr',
    }));
    const defaultIndex = r.audioTracks?.[r.defaultAudioTrackIndex || 0]?.defaultCaptionTrackIndex ?? 0;
    const sel = selectTrack(tracks, target, {
        preferManual: input.preferManual !== false,
        allowTranslation: input.allowTranslation !== false,
        fallbackToAnyLanguage: input.fallbackToAnyLanguage !== false,
        defaultIndex,
    });
    if (!sel) return { ...meta, status: 'error', error: `NO_TRANSCRIPT_IN_LANGUAGE: no "${target}" captions (available: ${available.map((a) => a.code).join(', ')})`, availableLanguages: available, data: [] };

    let track = sel.track;
    let translated = false;
    let segs = null;
    if (sel.translateTo) {
        const res = await deps.http.get(`${cleanBaseUrl(track.baseUrl)}&tlang=${encodeURIComponent(sel.translateTo)}`, { once: true });
        if (res.status === 200) {
            const s = parseTimedText(res.body);
            if (s.length) { segs = s; translated = true; }
        }
        if (!segs) {
            if (input.fallbackToAnyLanguage === false) {
                return { ...meta, status: 'error', error: `TRANSLATION_UNAVAILABLE: could not translate to "${target}" (available: ${available.map((a) => a.code).join(', ')})`, availableLanguages: available, data: [] };
            }
            track = sel.fallback || track;
        }
    }
    if (!segs) {
        const res = await deps.http.get(cleanBaseUrl(track.baseUrl), {});
        if (res.status !== 200) return { ...meta, status: 'error', error: `Transcript HTTP ${res.status}`, availableLanguages: available, data: [] };
        segs = parseTimedText(res.body);
        if (!segs.length) return { ...meta, status: 'error', error: 'EMPTY_TRANSCRIPT', availableLanguages: available, data: [] };
    }

    const lang = translated ? sel.translateTo : track.languageCode;
    const fullText = toFullText(segs);
    const out = {
        ...meta,
        language: lang,
        languageName: translated ? languageName(lang) : (trackName(track) || languageName(lang)),
        sourceLanguage: track.languageCode,
        isAutoGenerated: track.kind === 'asr',
        isTranslated: translated,
        requestedLanguage: target,
        availableLanguages: available,
        data: toLeaderSegments(segs),
        segmentCount: segs.length,
        wordCount: fullText ? fullText.split(/\s+/).length : 0,
    };
    if (input.includeFullText !== false) out.fullText = fullText;
    if (input.includeSrt) out.srt = toSrt(segs);
    if (input.includeVtt) out.vtt = toVtt(segs);
    out.status = 'ok';
    out.error = null;
    return out;
}

export async function runScraper(input, deps) {
    const log = deps.log || console;
    const setStatus = deps.setStatus || (async () => {});
    const { videos, lists, invalid, seen } = collectTargets(input);
    if (!videos.length && !lists.length) {
        throw new UserInputError(invalid.length
            ? `No valid YouTube video, channel or playlist URL found in input (got: ${invalid.slice(0, 3).join(', ')}).`
            : 'Input "videoUrl" is required: paste a YouTube video URL (or several, one per line).');
    }
    for (const bad of invalid) log.warning(`Skipping unrecognized input: ${bad}`);

    const maxPerList = Math.max(1, Math.min(500, Number(input.maxVideosPerChannel) || 15));
    let failedTargets = 0;
    for (const l of lists) {
        try {
            const items = await resolveList(l, deps, maxPerList);
            for (const it of items) {
                if (seen.has(it.id)) continue;
                seen.add(it.id);
                videos.push({ id: it.id, source: l.source, publishedAt: it.published || undefined });
            }
            log.info(`${l.source}: ${items.length} videos`);
        } catch (err) {
            failedTargets++;
            log.warning(err.message);
            await deps.pushData({ videoUrl: null, inputUrl: l.source, status: 'error', error: err.message, data: [] });
        }
    }

    const targets = videos.length + lists.length;
    let ok = 0;
    let failed = 0;
    let stopped = false;
    let next = 0;
    const startBudget = deps.budget ? deps.budget([EVENT]) : Infinity;
    let reserved = 0;
    const concurrency = Math.max(1, Math.min(10, Number(input.maxConcurrency) || 3));
    await setStatus(`Fetching ${videos.length} transcript(s)...`);

    async function worker() {
        while (next < videos.length) {
            if (reserved >= startBudget) { stopped = true; return; }
            const v = videos[next++];
            reserved++;
            let rec;
            try {
                rec = await processVideo(v, input, deps);
            } catch (err) {
                rec = { videoUrl: `https://www.youtube.com/watch?v=${v.id}`, videoId: v.id, inputUrl: v.source, status: 'error', error: err.message, data: [] };
            }
            if (rec.status === 'ok') {
                await deps.pushData(rec);
                await deps.charge(EVENT, 1);
                ok++;
            } else {
                reserved--;
                failed++;
                log.warning(`${v.id}: ${rec.error}`);
                await deps.pushData(rec);
            }
            if ((ok + failed) % 10 === 0) await setStatus(`${ok} transcript(s) done, ${failed} failed, ${videos.length - ok - failed} left`);
        }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));

    let message = `Done: ${ok} transcript(s) extracted, ${failed} video(s) without transcript.`;
    if (stopped) message = `Stopped at the max charge limit you set: ${ok} transcript(s) extracted. Raise the limit to get more.`;
    await setStatus(message, { terminal: true });
    return { total: ok, failed, targets, failedTargets: failedTargets + failed, stopped, message };
}
