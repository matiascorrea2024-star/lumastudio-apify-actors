import { Actor } from 'apify';

const UA = 'Mozilla/5.0 (compatible; LumaStudioPredictionActor/1.0; +https://apify.com/lunastudio)';

async function fetchJson(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

function clampProb(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  if (n > 1 && n <= 100) return Number((n / 100).toFixed(4));
  if (n < 0 || n > 1) return null;
  return Number(n.toFixed(4));
}

function parseArr(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try { const p = JSON.parse(val); return Array.isArray(p) ? p : []; } catch { return []; }
  }
  return [];
}

async function getPolymarket(limit, query) {
  const qs = new URLSearchParams({ limit: String(query ? Math.min(100, limit * 3) : limit), active: 'true', closed: 'false', order: 'volume24hr', ascending: 'false' });
  const arr = await fetchJson(`https://gamma-api.polymarket.com/markets?${qs.toString()}`);
  const ql = query.toLowerCase();
  const out = [];
  for (const m of (Array.isArray(arr) ? arr : [])) {
    const title = String(m.question || m.title || '').trim();
    if (!title) continue;
    if (ql && !title.toLowerCase().includes(ql) && !String(m.description || '').toLowerCase().includes(ql)) continue;
    const outcomes = parseArr(m.outcomes);
    const prices = parseArr(m.outcomePrices).map(clampProb);
    let yesProb = prices[0] ?? null;
    let noProb = prices[1] ?? (yesProb !== null ? Number((1 - yesProb).toFixed(4)) : null);
    if (outcomes.length >= 2) {
      const yi = outcomes.findIndex((o) => String(o).toLowerCase() === 'yes');
      const ni = outcomes.findIndex((o) => String(o).toLowerCase() === 'no');
      if (yi >= 0 && prices[yi] !== null) yesProb = prices[yi];
      if (ni >= 0 && prices[ni] !== null) noProb = prices[ni];
    }
    const bb = clampProb(m.bestBid);
    const ba = clampProb(m.bestAsk);
    out.push({
      ok: true,
      source: 'polymarket',
      id: String(m.id || m.conditionId || ''),
      title,
      yesProb,
      noProb,
      yesPct: yesProb !== null ? Number((yesProb * 100).toFixed(2)) : null,
      spreadBps: bb !== null && ba !== null && ba >= bb ? Math.round((ba - bb) * 10000) : null,
      volume24hUsd: Number(Number(m.volume24hr || 0).toFixed(2)),
      liquidityUsd: Number(Number(m.liquidityNum || m.liquidity || 0).toFixed(2)),
      closeTime: m.endDate || m.endDateIso || null,
      url: m.slug ? `https://polymarket.com/event/${m.slug}` : 'https://polymarket.com',
      fetchedAt: new Date().toISOString(),
    });
    if (out.length >= limit) break;
  }
  return out;
}

async function getKalshi(limit, query) {
  const qs = new URLSearchParams({ limit: String(Math.min(200, query ? limit * 5 : limit * 2)), status: 'open' });
  const data = await fetchJson(`https://api.elections.kalshi.com/trade-api/v2/markets?${qs.toString()}`);
  const ql = query.toLowerCase();
  const out = [];
  for (const m of (Array.isArray(data.markets) ? data.markets : [])) {
    const title = String(m.title || m.yes_sub_title || m.ticker || '').trim();
    if (!title) continue;
    if (ql && !title.toLowerCase().includes(ql) && !String(m.ticker || '').toLowerCase().includes(ql)) continue;
    const yb = m.yes_bid_dollars !== undefined ? clampProb(m.yes_bid_dollars) : (m.yes_bid !== undefined ? clampProb(Number(m.yes_bid) / 100) : null);
    const ya = m.yes_ask_dollars !== undefined ? clampProb(m.yes_ask_dollars) : (m.yes_ask !== undefined ? clampProb(Number(m.yes_ask) / 100) : null);
    const lp = m.last_price_dollars !== undefined ? clampProb(m.last_price_dollars) : (m.last_price !== undefined ? clampProb(Number(m.last_price) / 100) : null);
    const yesProb = yb !== null && ya !== null && (yb > 0 || ya > 0) ? Number(((yb + ya) / 2).toFixed(4)) : (lp > 0 ? lp : null);
    out.push({
      ok: true,
      source: 'kalshi',
      id: String(m.ticker || ''),
      title,
      yesProb,
      noProb: yesProb !== null ? Number((1 - yesProb).toFixed(4)) : null,
      yesPct: yesProb !== null ? Number((yesProb * 100).toFixed(2)) : null,
      spreadBps: yb !== null && ya !== null && ya >= yb ? Math.round((ya - yb) * 10000) : null,
      volume24hUsd: Number(Number(m.volume_24h || 0).toFixed(2)),
      liquidityUsd: Number(Number(m.liquidity_dollars || m.open_interest || 0).toFixed(2)),
      closeTime: m.close_time || m.expiration_time || null,
      url: m.event_ticker ? `https://kalshi.com/markets/${String(m.event_ticker).toLowerCase()}` : 'https://kalshi.com',
      fetchedAt: new Date().toISOString(),
    });
  }
  out.sort((a, b) => b.volume24hUsd - a.volume24hUsd);
  return out.slice(0, limit);
}

async function getManifold(limit, query) {
  const url = query
    ? `https://api.manifold.markets/v0/search-markets?term=${encodeURIComponent(query)}&filter=open&sort=liquidity&limit=${limit}`
    : `https://api.manifold.markets/v0/search-markets?term=&filter=open&sort=24-hour-vol&limit=${limit}`;
  const arr = await fetchJson(url);
  return (Array.isArray(arr) ? arr : []).slice(0, limit).map((m) => {
    const yesProb = m.outcomeType === 'BINARY' ? clampProb(m.probability) : null;
    return {
      ok: true,
      source: 'manifold',
      id: String(m.id || ''),
      title: String(m.question || '').trim(),
      yesProb,
      noProb: yesProb !== null ? Number((1 - yesProb).toFixed(4)) : null,
      yesPct: yesProb !== null ? Number((yesProb * 100).toFixed(2)) : null,
      spreadBps: null,
      volume24hUsd: Number(Number(m.volume24Hours || 0).toFixed(2)),
      liquidityUsd: Number(Number(m.totalLiquidity || 0).toFixed(2)),
      closeTime: m.closeTime ? new Date(m.closeTime).toISOString() : null,
      url: m.url || 'https://manifold.markets',
      fetchedAt: new Date().toISOString(),
    };
  });
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const sources = Array.isArray(input.sources) && input.sources.length ? input.sources.map((s) => String(s).toLowerCase()) : ['polymarket', 'kalshi', 'manifold'];
const query = String(input.query || '').trim();
const limit = Math.max(1, Math.min(Number(input.maxMarketsPerSource) || 25, 100));

const results = [];
for (const s of sources) {
  try {
    if (s === 'polymarket') results.push(...(await getPolymarket(limit, query)));
    else if (s === 'kalshi') results.push(...(await getKalshi(limit, query)));
    else if (s === 'manifold') results.push(...(await getManifold(limit, query)));
  } catch (err) {
    Actor.log.warning(`Source ${s} failed: ${err.message}`);
  }
}

for (const item of results) {
  await Actor.pushData(item);
  try {
    await Actor.charge({ eventName: 'market-extracted', count: 1 });
  } catch (_e) {}
}

Actor.log.info(`Extracted ${results.length} live prediction markets across ${sources.join(', ')}.`);
await Actor.exit();
