import { Actor } from 'apify';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

async function fetchJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function toIso(val) {
  if (!val) return null;
  if (typeof val === 'number') {
    const ms = val > 1e12 ? val : val * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toISOString();
}

function toNum(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function fetchRemoteOK() {
  const data = await fetchJson('https://remoteok.com/api');
  if (!Array.isArray(data)) return [];
  return data
    .filter((x) => x && x.id && x.position)
    .map((x) => ({
      ok: true,
      source: 'remoteok',
      jobId: String(x.id),
      title: String(x.position || '').trim(),
      company: String(x.company || '').trim(),
      companyLogo: x.company_logo || null,
      location: String(x.location || 'Worldwide').trim(),
      remote: true,
      tags: Array.isArray(x.tags) ? x.tags.slice(0, 12) : [],
      salaryMin: toNum(x.salary_min),
      salaryMax: toNum(x.salary_max),
      currency: x.salary_min || x.salary_max ? 'USD' : null,
      publishedAt: toIso(x.date || x.epoch),
      applyUrl: x.apply_url || x.url || null,
    }));
}

async function fetchRemotive(limit) {
  const data = await fetchJson(`https://remotive.com/api/remote-jobs?limit=${Math.min(limit * 2, 100)}`);
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs.map((x) => ({
    ok: true,
    source: 'remotive',
    jobId: String(x.id || ''),
    title: String(x.title || '').trim(),
    company: String(x.company_name || '').trim(),
    companyLogo: x.company_logo || null,
    location: String(x.candidate_required_location || 'Worldwide').trim(),
    remote: true,
    tags: Array.isArray(x.tags) ? x.tags.slice(0, 12) : (x.category ? [x.category] : []),
    salaryMin: null,
    salaryMax: null,
    currency: x.salary ? String(x.salary).slice(0, 40) : null,
    publishedAt: toIso(x.publication_date),
    applyUrl: x.url || null,
  }));
}

async function fetchArbeitnow() {
  const data = await fetchJson('https://www.arbeitnow.com/api/job-board-api');
  const jobs = Array.isArray(data?.data) ? data.data : [];
  return jobs
    .filter((x) => x && x.title && x.remote !== false)
    .map((x) => ({
      ok: true,
      source: 'arbeitnow',
      jobId: String(x.slug || ''),
      title: String(x.title || '').trim(),
      company: String(x.company_name || '').trim(),
      companyLogo: null,
      location: String(x.location || 'Remote').trim(),
      remote: Boolean(x.remote),
      tags: Array.isArray(x.tags) ? x.tags.slice(0, 12) : [],
      salaryMin: null,
      salaryMax: null,
      currency: null,
      publishedAt: toIso(x.created_at),
      applyUrl: x.url || null,
    }));
}

async function fetchHimalayas(limit) {
  const data = await fetchJson(`https://himalayas.app/jobs/api?limit=${Math.min(limit * 2, 100)}`);
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs.map((x) => ({
    ok: true,
    source: 'himalayas',
    jobId: String(x.guid || x.applicationLink || x.title || '').slice(0, 120),
    title: String(x.title || '').trim(),
    company: String(x.companyName || '').trim(),
    companyLogo: x.companyLogo || null,
    location: Array.isArray(x.locationRestrictions) && x.locationRestrictions.length ? x.locationRestrictions.join(', ') : 'Worldwide',
    remote: true,
    tags: Array.isArray(x.categories) ? x.categories.slice(0, 12) : [],
    salaryMin: toNum(x.minSalary),
    salaryMax: toNum(x.maxSalary),
    currency: x.currency || null,
    publishedAt: toIso(x.pubDate),
    applyUrl: x.applicationLink || x.guid || null,
  }));
}

await Actor.init();

const input = (await Actor.getInput()) || {};
const boards = Array.isArray(input.boards) && input.boards.length
  ? input.boards.map((b) => String(b).toLowerCase().trim())
  : ['remoteok', 'remotive', 'arbeitnow', 'himalayas'];
const keywords = Array.isArray(input.keywords)
  ? input.keywords.map((k) => String(k || '').toLowerCase().trim()).filter(Boolean)
  : [];
const maxPerBoard = Math.max(1, Math.min(Number(input.maxJobsPerBoard) || 25, 100));

const seen = new Set();
let totalPushed = 0;

for (const board of boards) {
  let rows = [];
  try {
    if (board === 'remoteok') rows = await fetchRemoteOK();
    else if (board === 'remotive') rows = await fetchRemotive(maxPerBoard);
    else if (board === 'arbeitnow') rows = await fetchArbeitnow();
    else if (board === 'himalayas') rows = await fetchHimalayas(maxPerBoard);
    else continue;
  } catch (err) {
    console.warn(`Board ${board} failed: ${err.message}`);
    continue;
  }

  let boardCount = 0;
  for (const job of rows) {
    if (boardCount >= maxPerBoard) break;
    if (!job.title) continue;
    if (keywords.length) {
      const hay = `${job.title} ${job.company} ${(job.tags || []).join(' ')} ${job.location}`.toLowerCase();
      if (!keywords.some((kw) => hay.includes(kw))) continue;
    }
    const dedupeKey = `${job.company.toLowerCase()}::${job.title.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    await Actor.pushData({ ...job, fetchedAt: new Date().toISOString() });
    boardCount += 1;
    totalPushed += 1;
    try {
      await Actor.charge({ eventName: 'job-extracted', count: 1 });
    } catch (_e) {}
  }
}

console.log(`Extracted ${totalPushed} deduplicated remote jobs across ${boards.join(', ')}.`);
await Actor.exit();
