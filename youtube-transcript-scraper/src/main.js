import { Actor, log } from 'apify';
import { gotScraping } from 'got-scraping';
import { runScraper, UserInputError } from './scraper.js';

const BACKOFF_MS = [3000, 10000, 30000];
const MAX_RETRIES = 4;
const DEFAULT_HEADERS = {
    'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'accept-language': 'en-US,en;q=0.9',
};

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

    const gate = throttle(proxyConfig ? 100 : 250);
    let sessionSeq = 0;

    async function request(opts, { once = false } = {}) {
        let lastStatus = 0;
        const retries = once ? 0 : MAX_RETRIES;
        for (let attempt = 0; attempt <= retries; attempt++) {
            await gate();
            const proxyUrl = proxyConfig ? await proxyConfig.newUrl(`yt${Date.now().toString(36)}_${sessionSeq++}`) : undefined;
            let status = 0;
            let body = '';
            try {
                const res = await gotScraping({
                    ...opts,
                    proxyUrl,
                    followRedirect: true,
                    throwHttpErrors: false,
                    retry: { limit: 0 },
                    timeout: { request: 30000 },
                    useHeaderGenerator: false,
                    http2: false,
                });
                status = res.statusCode;
                body = res.body;
            } catch (err) {
                log.debug(`Request failed: ${err.message}`);
            }
            if (status === 200 || status === 400 || status === 404) return { status, body };
            if (status) lastStatus = status;
            if (attempt >= retries) break;
            const wait = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
            log.debug(`HTTP ${status || 'network error'}; retry ${attempt + 1} in ${wait / 1000}s`);
            await sleep(wait);
        }
        return { status: lastStatus || 0, body: '' };
    }

    const get = (url, { headers, once } = {}) => request({ url, headers: { ...DEFAULT_HEADERS, ...(headers || {}) } }, { once });
    const post = (url, jsonBody, { headers } = {}) => request({
        url,
        method: 'POST',
        body: JSON.stringify(jsonBody),
        headers: { ...DEFAULT_HEADERS, 'content-type': 'application/json', ...(headers || {}) },
    });

    const isPpe = () => {
        try { return Actor.getChargingManager().getPricingInfo()?.isPayPerEvent === true; } catch { return false; }
    };

    const deps = {
        http: { get, post },
        pushData: (records) => Actor.pushData(records),
        charge: (eventName, count) => Actor.charge({ eventName, count }),
        budget: (events) => {
            if (!isPpe()) return Infinity;
            const cm = Actor.getChargingManager();
            const n = Math.min(...events.map((e) => cm.calculateMaxEventChargeCountWithinLimit(e)));
            return Number.isFinite(n) ? Math.floor(n) : Infinity;
        },
        log,
        setStatus: (m, { terminal } = {}) => Actor.setStatusMessage(m, { isStatusMessageTerminal: !!terminal }),
        now: () => Date.now(),
    };

    const res = await runScraper(input, deps);
    log.info(`Result: ${JSON.stringify({ total: res.total, failed: res.failed, targets: res.targets, failedTargets: res.failedTargets, stopped: res.stopped })}`);
    if (res.total === 0 && res.failedTargets > 0 && res.failedTargets === res.targets) {
        await Actor.fail(res.message.startsWith('Done') ? 'All videos failed: YouTube returned no transcript. Check the error field in the dataset, try again later or enable a proxy.' : res.message);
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
