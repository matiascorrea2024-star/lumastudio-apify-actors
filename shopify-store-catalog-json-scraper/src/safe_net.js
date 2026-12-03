import dns from 'node:dns/promises';
import net from 'node:net';

export const MAX_BODY_BYTES = 2 * 1024 * 1024;
export const MAX_REDIRECTS = 5;

export function isPrivateIp(rawIp) {
  const ip = String(rawIp || '').replace(/^\[|\]$/g, '').toLowerCase();
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const bare = ip.split('%')[0];
    if (bare === '::1' || bare === '::') return true;
    if (/^(fc|fd)[0-9a-f]{2}:/i.test(bare) || /^fe[89ab][0-9a-f]:/i.test(bare) || /^ff[0-9a-f]{2}:/i.test(bare)) return true;
    const v4 = bare.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (v4) return isPrivateIp(v4[1]);
    const v4h = bare.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (v4h) {
      const hi = parseInt(v4h[1], 16);
      const lo = parseInt(v4h[2], 16);
      return isPrivateIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return false;
  }
  return true;
}

export function normalizePublicUrl(raw, base = null) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:/i.test(s)) return null;
  let u;
  try {
    u = base ? new URL(s, base) : new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
  } catch (_e) { return null; }
  if (!/^https?:$/i.test(u.protocol)) return null;
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null;
  if (net.isIP(host) && isPrivateIp(host)) return null;
  return u.href;
}

async function assertPublicHost(urlStr) {
  const host = new URL(urlStr).hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Blocked private IP target');
    return;
  }
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs || addrs.length === 0) throw new Error('DNS resolution failed');
  for (const r of addrs) {
    if (isPrivateIp(r.address)) throw new Error('Blocked private DNS target');
  }
}

async function readBoundedText(resp, maxBytes = MAX_BODY_BYTES) {
  if (!resp.body || typeof resp.body.getReader !== 'function') {
    return (await resp.text()).slice(0, maxBytes);
  }
  const reader = resp.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > maxBytes) {
        const slice = value.subarray(0, Math.max(0, maxBytes - total));
        if (slice.byteLength > 0) chunks.push(slice);
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    try { reader.releaseLock(); } catch (_e) {}
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
}

function getHeaderCookies(headers) {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const raw = headers.get('set-cookie');
  return raw ? [raw] : [];
}

export async function safeFetch(initialUrl, { method = 'GET', timeoutMs = 12000, maxBytes = MAX_BODY_BYTES, userAgent = 'LumaStudioAuditor/1.0', headers: extraHeaders = {} } = {}) {
  let current = normalizePublicUrl(initialUrl);
  if (!current) throw new Error('Invalid or blocked URL');
  const initialOrigin = new URL(current).origin;
  const allSetCookies = [];
  const deadline = Date.now() + timeoutMs;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(current);
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('Request timeout exceeded');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), remaining);
    const reqHeaders = {
      'User-Agent': userAgent,
      Accept: 'text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.8',
    };
    const sameOrigin = new URL(current).origin === initialOrigin;
    for (const [k, v] of Object.entries(extraHeaders || {})) {
      if (v === undefined || v === null) continue;
      if (!sameOrigin && /^(authorization|cookie)$/i.test(k)) continue;
      reqHeaders[k] = String(v);
    }
    try {
      const resp = await fetch(current, {
        method,
        redirect: 'manual',
        signal: ctrl.signal,
        headers: reqHeaders,
      });
      for (const c of getHeaderCookies(resp.headers)) allSetCookies.push(c);

      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        try { await resp.body?.cancel(); } catch (_e) {}
        if (!loc) return { resp, finalUrl: current, text: '', allSetCookies };
        const nextUrl = normalizePublicUrl(loc, current);
        if (!nextUrl) throw new Error('Blocked redirect target');
        current = nextUrl;
        continue;
      }
      // Keep AbortController active throughout body reading to prevent slowloris hangs
      const text = method === 'HEAD' ? '' : await readBoundedText(resp, maxBytes);
      return { resp, finalUrl: current, text, allSetCookies };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Too many redirects');
}

export async function runPool(items, concurrency, worker) {
  const out = new Array(items.length);
  let idx = 0;
  const count = Math.min(Math.max(1, concurrency), Math.max(1, items.length));
  await Promise.all(Array.from({ length: count }, async () => {
    while (idx < items.length) {
      const i = idx++;
      try {
        out[i] = await worker(items[i], i);
      } catch (err) {
        out[i] = { url: items[i], ok: false, error: err?.message || String(err) };
      }
    }
  }));
  return out;
}
