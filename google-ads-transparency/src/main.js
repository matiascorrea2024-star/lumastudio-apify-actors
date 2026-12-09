import { Actor, log } from 'apify';
import { gotScraping } from 'got-scraping';
import { parseRpc } from './parse.js';
import { runScraper, UserInputError } from './scraper.js';

const BASE = 'https://adstransparency.google.com';
const HEADERS = {
    'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'content-type': 'application/x-www-form-urlencoded',
    origin: BASE,
    referer: `${BASE}/`,
    'accept-language': 'en-US,en;q=0.9',
};
const BACKOFF_MS = [5000, 15000, 45000];
const MAX_RETRIES = 6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function throttle(gapMs) {
    let chain = Promise.resolve();
    let last = 0;
    return () => {
        const turn = chain.then(async () => {
            const wait = last + gapMs - Date.now();
            if (wait > 0) await sleep(wait);
            last = Date.now();
        });
        chain = turn.catch(() => {});
        return turn;
    };
}

await Actor.init();

try {
    const input = (await Actor.getInput()) || {};

    let proxyConfig = null;
    if (input.proxyConfiguration?.useApifyProxy || input.proxyConfiguration?.proxyUrls?.length) {
        try {
            proxyConfig = await Actor.createProxyConfiguration(input.proxyConfiguration);
        } catch (err) {
            log.warning(`Proxy not available (${err.message}); continuing without proxy.`);
        }
    }
    let switchedToResidential = (input.proxyConfiguration?.apifyProxyGroups || []).includes('RESIDENTIAL');
    let rpcGate = throttle(proxyConfig ? 300 : 1100);
    const getGate = throttle(150);
    let sessionSeq = 0;
    let consecutive429 = 0;

    async function rpc(service, method, body) {
        const url = `${BASE}/anji/_/rpc/${service}/${method}?authuser=0`;
        const form = `f.req=${encodeURIComponent(JSON.stringify(body))}`;
        let lastErr = null;
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            await rpcGate();
            const proxyUrl = proxyConfig ? await proxyConfig.newUrl(`s${Date.now().toString(36)}_${sessionSeq++}`) : undefined;
            let status = 0;
            let text = '';
            try {
                const res = await gotScraping({
                    url,
                    method: 'POST',
                    body: form,
                    headers: HEADERS,
                    proxyUrl,
                    throwHttpErrors: false,
                    retry: { limit: 0 },
                    timeout: { request: 30000 },
                    useHeaderGenerator: false,
                    http2: false,
                });
                status = res.statusCode;
                text = res.body;
            } catch (err) {
                lastErr = err;
            }
            if (status === 200) {
                const json = parseRpc(text);
                if (json) {
                    consecutive429 = 0;
                    return { status, json };
                }
                lastErr = new Error('Unparseable response from Transparency Center');
            } else if (status === 400 || status === 404) {
                consecutive429 = 0;
                return { status, json: parseRpc(text) };
            } else if (status) {
                lastErr = new Error(`HTTP ${status} from Transparency Center`);
            }
            if (status === 429) {
                consecutive429++;
                if (consecutive429 >= 3 && !switchedToResidential) {
                    try {
                        proxyConfig = await Actor.createProxyConfiguration({ groups: ['RESIDENTIAL'] });
                        switchedToResidential = true;
                        rpcGate = throttle(300);
                        log.warning('Google is rate limiting this IP; switched to RESIDENTIAL proxy.');
                    } catch (err) {
                        switchedToResidential = true;
                        log.warning(`Could not switch to RESIDENTIAL proxy: ${err.message}`);
                    }
                }
            }
            if (attempt === MAX_RETRIES) break;
            const wait = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
            log.debug(`${service}/${method} failed (${lastErr?.message}); retry ${attempt + 1} in ${wait / 1000}s`);
            await sleep(wait);
        }
        throw lastErr || new Error(`${service}/${method} failed`);
    }

    const getCache = new Map();
    async function get(url) {
        if (getCache.has(url)) return getCache.get(url);
        await getGate();
        let text = null;
        try {
            const res = await gotScraping({
                url,
                headers: { 'user-agent': HEADERS['user-agent'], referer: `${BASE}/` },
                throwHttpErrors: false,
                retry: { limit: 1 },
                timeout: { request: 20000 },
                useHeaderGenerator: false,
                http2: false,
            });
            if (res.statusCode === 200) text = res.body;
        } catch { /* optional enrichment */ }
        getCache.set(url, text);
        return text;
    }

    const isPpe = () => {
        try { return Actor.getChargingManager().getPricingInfo()?.isPayPerEvent === true; } catch { return false; }
    };

    let kv;
    if (input.onlyNewAds) {
        const name = String(input.monitorStoreName || 'ads-transparency-monitor')
            .replace(/[^a-zA-Z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 63) || 'ads-transparency-monitor';
        const store = await Actor.openKeyValueStore(name);
        kv = { get: (k) => store.getValue(k), set: (k, v) => store.setValue(k, v) };
    }

    const deps = {
        http: { rpc, get },
        pushData: (records) => Actor.pushData(records),
        charge: (eventName, count) => Actor.charge({ eventName, count }),
        budget: (events) => {
            if (!isPpe()) return Infinity;
            const cm = Actor.getChargingManager();
            const n = Math.min(...events.map((e) => cm.calculateMaxEventChargeCountWithinLimit(e)));
            return Number.isFinite(n) ? Math.floor(n) : Infinity;
        },
        kv,
        log,
        setStatus: (m, { terminal } = {}) => Actor.setStatusMessage(m, { isStatusMessageTerminal: !!terminal }),
    };

    const res = await runScraper(input, deps);
    log.info(`Done: ${JSON.stringify({ ads: res.ads, advertisers: res.advertisers, detail: res.detail, adText: res.adText, targets: res.targets, failedTargets: res.failedTargets })}`);
    if (!res.outOfWindow && res.total === 0 && res.failedTargets > 0 && res.failedTargets === res.targets) {
        await Actor.fail(res.message || 'All searches failed. Google may be rate limiting; try again with the RESIDENTIAL proxy.');
    } else {
        await Actor.exit();
    }
} catch (err) {
    if (err instanceof UserInputError || err?.isUserInputError) {
        await Actor.fail(err.message);
    } else {
        log.exception(err, 'Unexpected error');
        await Actor.fail(`Unexpected error: ${err.message}`);
    }
}
