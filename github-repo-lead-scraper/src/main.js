import { Actor } from 'apify';
import { safeFetch } from './safe_net.js';

function parseRepoSlug(raw) {
  const s = String(raw || '').trim();
  const urlM = s.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  const slugM = !urlM ? s.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/) : null;
  const m = urlM || slugM;
  if (!m) throw new Error(`Invalid GitHub repo URL or owner/repo slug: ${raw}`);
  const owner = m[1];
  const repo = m[2].replace(/\.git$/i, '');
  if (!owner || !repo || owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    throw new Error(`Invalid path segment in GitHub repo slug: ${raw}`);
  }
  return { owner, repo };
}

async function fetchRepo({ owner, repo: repoName }, githubToken, includeOwnerProfile, timeoutMs) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'LumaStudio-GitHub-Intel/1.0',
  };
  if (githubToken) headers.Authorization = `Bearer ${githubToken}`;

  const res = await safeFetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`,
    { timeoutMs, maxBytes: 500_000, headers }
  );
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 300) {
    throw new Error(`GitHub API HTTP ${status} for ${owner}/${repoName}`);
  }
  const repo = JSON.parse(res.text || '{}');
  if (!repo || !repo.full_name) {
    throw new Error(`Unexpected GitHub API payload for ${owner}/${repoName}`);
  }
  let ownerProfile = null;
  if (includeOwnerProfile && repo.owner?.login) {
    const uRes = await safeFetch(`https://api.github.com/users/${encodeURIComponent(repo.owner.login)}`, { timeoutMs: Math.min(timeoutMs, 8000), maxBytes: 250_000, headers }).catch(() => null);
    if (uRes && uRes.resp?.status === 200) {
      try {
        const u = JSON.parse(uRes.text || '{}');
        ownerProfile = {
          login: u.login,
          name: u.name || null,
          type: u.type || null,
          company: u.company || null,
          blog: u.blog || null,
          location: u.location || null,
          email: u.email || null,
          twitterUsername: u.twitter_username || null,
          followers: u.followers ?? 0,
          publicRepos: u.public_repos ?? 0,
        };
      } catch {
        // ignore parse issue
      }
    }
  }

  return {
    ok: true,
    fullName: repo.full_name,
    url: repo.html_url,
    description: repo.description || null,
    homepage: repo.homepage || null,
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    openIssues: repo.open_issues_count ?? 0,
    language: repo.language || null,
    license: repo.license?.spdx_id || null,
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    archived: Boolean(repo.archived),
    createdAt: repo.created_at || null,
    pushedAt: repo.pushed_at || null,
    ownerLogin: repo.owner?.login || null,
    ownerEmail: ownerProfile?.email || null,
    ownerBlog: ownerProfile?.blog || null,
    ownerTwitter: ownerProfile?.twitterUsername ? `https://x.com/${ownerProfile.twitterUsername}` : null,
    ownerProfile,
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const repos = Array.isArray(input.repos) ? input.repos.filter((r) => typeof r === 'string' && r.trim()) : [];
const githubToken = typeof input.githubToken === 'string' ? input.githubToken.trim() : '';
const includeOwnerProfile = input.includeOwnerProfile !== false;
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 4, 1), 10);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 25000);

if (!repos.length) {
  await Actor.fail('Input "repos" must be a non-empty array of GitHub repository URLs or owner/repo slugs.');
  process.exit(1);
}

let total = 0;
let succeeded = 0;
let idx = 0;

async function worker() {
  while (idx < repos.length) {
    const cur = repos[idx++];
    let row;
    try {
      const parsed = parseRepoSlug(cur);
      row = await fetchRepo(parsed, githubToken, includeOwnerProfile, timeoutMs);
    } catch (err) {
      row = {
        fullName: cur,
        ok: false,
        stars: 0,
        forks: 0,
        language: null,
        homepage: null,
        ownerEmail: null,
        error: String(err?.message || err),
      };
    }
    total++;
    if (row.ok) succeeded++;
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'repo-enriched', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, repos.length) }, () => worker()));
await Actor.setValue('OUTPUT', { total, succeeded });
await Actor.exit();
