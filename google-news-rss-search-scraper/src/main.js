import { Actor, log } from 'apify';
import { gotScraping } from 'got-scraping';
import { runScraper, UserInputError } from './scraper.js';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const BACKOFF_MS = [5000, 15000, 45000];
const MAX_RETRIES = 5;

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

    const lang = String(input.language || '').split(/[:\-_]/).pop() || 'en';
    const headers = {
        'user-agent': UA,
        accept: 'application/rss+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': /^[a-z]{2}$/i.test(lang) && lang.toLowerCase() !== 'en' ? `${lang.toLowerCase()},en;q=0.8` : 'en-US,en;q=0.9',
    };
    const gate = throttle(proxyConfig ? 200 : 300);
    let sessionSeq = 0;

    async function get(url) {
        let lastStatus = 0;
        for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            await gate();
            const proxyUrl = proxyConfig ? await proxyConfig.newUrl(`gn${Date.now().toString(36)}_${sessionSeq++}`) : undefined;
            let status = 0;
            let body = '';
            try {
                const res = await gotScraping({
                    url,
                    headers,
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
                log.debug(`GET failed: ${err.message}`);
            }
            if (status === 200 || status === 400 || status === 404) return { status, body };
            if (status) lastStatus = status;
            if (attempt === MAX_RETRIES) break;
            const wait = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
            log.debug(`HTTP ${status || 'network error'}; retry ${attempt + 1} in ${wait / 1000}s`);
            await sleep(wait);
        }
        return { status: lastStatus || 0, body: '' };
    }

    const isPpe = () => {
        try { return Actor.getChargingManager().getPricingInfo()?.isPayPerEvent === true; } catch { return false; }
    };

    let kv;
    if (input.onlyNew || input.onlyNewArticles) {
        const name = String(input.monitorStoreName || 'google-news-monitor')
            .replace(/[^a-zA-Z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 63) || 'google-news-monitor';
        const store = await Actor.openKeyValueStore(name);
        kv = { get: (k) => store.getValue(k), set: (k, v) => store.setValue(k, v) };
    }

    const deps = {
        http: { get },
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
        now: () => Date.now(),
    };

    const res = await runScraper(input, deps);
    log.info(`Done: ${JSON.stringify({ total: res.total, targets: res.targets, failedTargets: res.failedTargets, edition: res.edition, stopped: res.stopped })}`);
    if (res.total === 0 && res.failedTargets > 0 && res.failedTargets === res.targets) {
        await Actor.fail(res.message.startsWith('Done') ? 'All searches failed: Google News did not answer. Try again later or enable a proxy.' : res.message);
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
