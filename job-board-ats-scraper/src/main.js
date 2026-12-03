import { Actor } from 'apify';
import { safeFetch } from './safe_net.js';

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function detectAtsTarget(raw) {
  const s = String(raw || '').trim();
  if (!s) throw new Error('Empty board entry');

  // Direct shorthands: "greenhouse:stripe", "lever:netflix", "ashby:linear"
  const shortM = s.match(/^(greenhouse|lever|ashby):([a-z0-9._-]+)$/i);
  if (shortM) return { ats: shortM[1].toLowerCase(), slug: shortM[2] };

  let u;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    throw new Error(`Invalid ATS board URL or shorthand: ${s}`);
  }
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split('/').filter(Boolean);
  const hostMatches = (domain) => host === domain || host.endsWith('.' + domain);

  if (hostMatches('greenhouse.io')) {
    const slug = host === 'boards-api.greenhouse.io'
      ? parts[2]
      : (parts[0] === 'embed' ? (u.searchParams.get('for') || '') : parts[0]);
    if (!slug) throw new Error(`Missing Greenhouse board token in ${s}`);
    return { ats: 'greenhouse', slug };
  }
  if (hostMatches('lever.co')) {
    const slug = host === 'api.lever.co' ? parts[2] : parts[0];
    if (!slug) throw new Error(`Missing Lever company slug in ${s}`);
    return { ats: 'lever', slug };
  }
  if (hostMatches('ashbyhq.com')) {
    const slug = host === 'api.ashbyhq.com' ? parts[2] : parts[0];
    if (!slug) throw new Error(`Missing Ashby company slug in ${s}`);
    return { ats: 'ashby', slug };
  }
  throw new Error(`Unsupported ATS domain (use Greenhouse, Lever, or Ashby URL, or greenhouse:slug / lever:slug / ashby:slug): ${s}`);
}

async function fetchAtsJobs(target, timeoutMs) {
  const { ats, slug } = target;
  if (ats === 'greenhouse') {
    const api = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`;
    const res = await safeFetch(api, { timeoutMs, maxBytes: 15_000_000 });
    if ((res.resp?.status ?? 0) !== 200) throw new Error(`Greenhouse HTTP ${res.resp?.status} for ${slug}`);
    let doc;
    try {
      doc = JSON.parse(res.text || '{}');
    } catch {
      // Fallback without HTML content for ultra-large enterprise boards
      const lite = await safeFetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`, { timeoutMs, maxBytes: 15_000_000 });
      if ((lite.resp?.status ?? 0) !== 200) throw new Error(`Greenhouse HTTP ${lite.resp?.status} for ${slug}`);
      doc = JSON.parse(lite.text || '{}');
    }
    if (!Array.isArray(doc.jobs)) throw new Error(`Invalid Greenhouse payload for ${slug}`);
    return doc.jobs.map((j) => {
      const loc = j.location?.name || '';
      const dept = j.departments?.[0]?.name || null;
      return {
        ok: true,
        ats: 'greenhouse',
        company: slug,
        jobId: String(j.id),
        title: String(j.title || '').trim(),
        department: dept,
        location: loc || null,
        isRemote: /\bremote\b/i.test(`${loc} ${j.title || ''}`),
        employmentType: null,
        applyUrl: j.absolute_url || null,
        publishedAt: j.updated_at || j.first_published || null,
        descriptionSnippet: stripHtml(j.content).slice(0, 400),
      };
    });
  }

  if (ats === 'lever') {
    const api = `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;
    const res = await safeFetch(api, { timeoutMs, maxBytes: 15_000_000 });
    if ((res.resp?.status ?? 0) !== 200) throw new Error(`Lever HTTP ${res.resp?.status} for ${slug}`);
    const arr = JSON.parse(res.text || '[]');
    if (!Array.isArray(arr)) throw new Error(`Invalid Lever payload for ${slug}`);
    return arr.map((j) => {
      const loc = j.categories?.location || '';
      return {
        ok: true,
        ats: 'lever',
        company: slug,
        jobId: String(j.id),
        title: String(j.text || '').trim(),
        department: j.categories?.department || j.categories?.team || null,
        location: loc || null,
        isRemote: j.workplaceType === 'remote' || /\bremote\b/i.test(`${loc} ${j.text || ''}`),
        employmentType: j.categories?.commitment || null,
        applyUrl: j.hostedUrl || j.applyUrl || null,
        publishedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
        descriptionSnippet: stripHtml(j.descriptionPlain || j.description).slice(0, 400),
      };
    });
  }

  // Ashby public posting API
  const api = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`;
  const res = await safeFetch(api, { timeoutMs, maxBytes: 15_000_000 });
  if ((res.resp?.status ?? 0) !== 200) throw new Error(`Ashby HTTP ${res.resp?.status} for ${slug}`);
  const doc = JSON.parse(res.text || '{}');
  if (!Array.isArray(doc.jobs)) throw new Error(`Invalid Ashby payload for ${slug}`);
  return doc.jobs.map((j) => {
    const loc = j.location || '';
    return {
      ok: true,
      ats: 'ashby',
      company: slug,
      jobId: String(j.id),
      title: String(j.title || '').trim(),
      department: j.department || j.team || null,
      location: loc || null,
      isRemote: Boolean(j.isRemote) || /\bremote\b/i.test(`${loc} ${j.title || ''}`),
      employmentType: j.employmentType || null,
      applyUrl: j.jobUrl || j.applyUrl || null,
      publishedAt: j.publishedAt || null,
      descriptionSnippet: stripHtml(j.descriptionPlain || j.descriptionHtml).slice(0, 400),
    };
  });
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const boards = Array.isArray(input.boards) ? input.boards.filter((b) => typeof b === 'string' && b.trim()) : [];
const keywordFilter = (Array.isArray(input.keywords) ? input.keywords : []).map((k) => String(k).trim().toLowerCase()).filter(Boolean);
const remoteOnly = Boolean(input.remoteOnly);
const maxJobsPerBoard = Math.min(Math.max(Number(input.maxJobsPerBoard) || 100, 1), 500);
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 6, 1), 15);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 30000);

if (!boards.length) {
  await Actor.fail('Input "boards" must be a non-empty array of Greenhouse, Lever, or Ashby URLs / shorthands (e.g. greenhouse:stripe, ashby:linear).');
  process.exit(1);
}

let totalJobs = 0;
let boardsSucceeded = 0;
const boardErrors = [];
let idx = 0;

async function worker() {
  while (idx < boards.length) {
    const cur = boards[idx++];
    try {
      const target = detectAtsTarget(cur);
      let jobs = await fetchAtsJobs(target, timeoutMs);
      boardsSucceeded++;
      if (remoteOnly) jobs = jobs.filter((j) => j.isRemote);
      if (keywordFilter.length) {
        jobs = jobs.filter((j) => {
          const hay = `${j.title} ${j.department || ''} ${j.location || ''} ${j.descriptionSnippet}`.toLowerCase();
          return keywordFilter.some((k) => hay.includes(k));
        });
      }
      jobs = jobs.slice(0, maxJobsPerBoard);
      if (jobs.length) {
        await Actor.pushData(jobs);
        totalJobs += jobs.length;
        try {
          await Actor.charge({ eventName: 'job-scraped', count: jobs.length });
        } catch {
          // Free / local runs ignore charge
        }
      }
    } catch (err) {
      boardErrors.push({ board: cur, error: String(err?.message || err) });
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, boards.length) }, () => worker()));
await Actor.setValue('OUTPUT', {
  boardsRequested: boards.length,
  boardsSucceeded,
  totalJobs,
  boardErrors,
});
await Actor.exit();
