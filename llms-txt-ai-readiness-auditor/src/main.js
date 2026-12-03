import { Actor } from 'apify';
import * as cheerio from 'cheerio';
import { safeFetch } from './safe_net.js';

const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'anthropic-ai',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Bytespider',
];

function parseRobotsForBots(robotsText) {
  const groups = [];
  let currentAgents = [];
  let currentRules = [];
  let sawRule = false;

  for (const rawLine of String(robotsText || '').split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();

    if (key === 'user-agent') {
      if (sawRule && currentAgents.length) {
        groups.push({ agents: currentAgents, rules: currentRules });
        currentAgents = [];
        currentRules = [];
        sawRule = false;
      }
      if (val) currentAgents.push(val.toLowerCase());
    } else if (key === 'disallow' || key === 'allow') {
      sawRule = true;
      currentRules.push({ type: key, path: val });
    }
  }
  if (currentAgents.length) groups.push({ agents: currentAgents, rules: currentRules });

  function evalRootAccess(botName) {
    const bLower = botName.toLowerCase();
    const specific = groups.filter((g) => g.agents.some((a) => a === bLower));
    const wildcard = groups.filter((g) => g.agents.includes('*'));
    const chosen = specific.length ? specific : wildcard;
    if (!chosen.length) return 'allowed';

    let bestAllow = -1;
    let bestDisallow = -1;
    for (const grp of chosen) {
      for (const r of grp.rules) {
        if (!r.path) continue; // Empty Disallow allows all per RFC 9309
        const matchesRoot = r.path === '/' || r.path === '/*' || r.path === '/$';
        if (!matchesRoot) continue;
        const score = r.path.length;
        if (r.type === 'allow' && score > bestAllow) bestAllow = score;
        if (r.type === 'disallow' && score > bestDisallow) bestDisallow = score;
      }
    }
    if (bestDisallow >= 0 && bestAllow < bestDisallow) return 'blocked';
    return 'allowed';
  }

  const policies = {};
  for (const bot of AI_BOTS) policies[bot] = evalRootAccess(bot);
  return policies;
}

function extractSchemaTypes($) {
  const types = new Set();
  const collect = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(collect);
      return;
    }
    if (node['@type']) {
      const t = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
      t.forEach((x) => {
        if (typeof x === 'string' && x.trim()) types.add(x.trim());
      });
    }
    if (Array.isArray(node['@graph'])) collect(node['@graph']);
  };
  $('script').each((_, el) => {
    const typeAttr = ($(el).attr('type') || '').trim().toLowerCase();
    if (!typeAttr.startsWith('application/ld+json')) return;
    try {
      const raw = $(el).text().trim();
      if (raw) collect(JSON.parse(raw));
    } catch {
      // ignore malformed JSON-LD blocks
    }
  });
  return [...types];
}

function buildSuggestedLlmsTxt(origin, title, description, navLinks) {
  const cleanTitle = (title || new URL(origin).hostname).replace(/\r?\n/g, ' ').trim();
  const cleanDesc = (description || 'Official website and documentation.').replace(/\r?\n/g, ' ').trim();
  const lines = [
    `# ${cleanTitle}`,
    '',
    `> ${cleanDesc}`,
    '',
    '## Key Pages',
    `- [Home](${origin}/): Main overview`,
  ];
  for (const link of navLinks.slice(0, 8)) {
    lines.push(`- [${link.label}](${link.url})`);
  }
  return lines.join('\n');
}

function isPlainMarkdown(r) {
  if (!r || !r.resp || r.resp.status !== 200) return false;
  const ct = (r.resp.headers?.get('content-type') || '').toLowerCase();
  const txt = (r.text || '').trim();
  if (!txt || /^<!doctype html|<html[\s>]/i.test(txt)) return false;
  if (ct.includes('text/html')) return false;
  return txt.length >= 15;
}

async function auditDomain(rawUrl, generateDraft, timeoutMs) {
  const res = await safeFetch(rawUrl, { timeoutMs, maxBytes: 1_500_000 });
  const status = res.resp?.status ?? 0;
  if (status < 200 || status >= 400) {
    throw new Error(`HTTP ${status} fetching target URL`);
  }

  const finalObj = new URL(res.finalUrl);
  const origin = finalObj.origin;
  const html = res.text || '';
  const $ = cheerio.load(html);

  const title = $('title').first().text().replace(/\s+/g, ' ').trim();
  let metaDesc = '';
  $('meta').each((_, el) => {
    if (metaDesc) return;
    if (($(el).attr('name') || '').trim().toLowerCase() === 'description') {
      metaDesc = ($(el).attr('content') || '').replace(/\s+/g, ' ').trim();
    }
  });
  const canonical = ($('link[rel="canonical"]').attr('href') || '').trim();
  const h1Count = $('h1').length;
  const hasMainOrArticle = $('main, article').length > 0;
  const schemaTypes = extractSchemaTypes($);

  const navLinks = [];
  const seenHref = new Set([`${origin}/`, origin]);
  $('header a[href], nav a[href], footer a[href]').each((_, el) => {
    if (navLinks.length >= 10) return;
    const href = ($(el).attr('href') || '').trim();
    const label = $(el).text().replace(/\s+/g, ' ').trim();
    if (!href || !label || label.length < 2 || label.length > 60) return;
    if (/^(mailto:|tel:|javascript:|#)/i.test(href)) return;
    try {
      const abs = new URL(href, origin);
      if (abs.origin !== origin) return;
      const clean = `${abs.origin}${abs.pathname}`;
      if (seenHref.has(clean)) return;
      seenHref.add(clean);
      navLinks.push({ label, url: clean });
    } catch {
      // ignore invalid link
    }
  });

  const [llmsRes, llmsFullRes, robotsRes] = await Promise.all([
    safeFetch(`${origin}/llms.txt`, { timeoutMs: Math.min(timeoutMs, 8000), maxBytes: 250_000 }).catch(() => null),
    safeFetch(`${origin}/llms-full.txt`, { timeoutMs: Math.min(timeoutMs, 8000), maxBytes: 500_000 }).catch(() => null),
    safeFetch(`${origin}/robots.txt`, { timeoutMs: Math.min(timeoutMs, 8000), maxBytes: 250_000 }).catch(() => null),
  ]);

  const hasLlmsTxt = isPlainMarkdown(llmsRes);
  const llmsBody = hasLlmsTxt ? (llmsRes.text || '') : '';
  const llmsHasH1 = hasLlmsTxt && /^#\s+\S+/m.test(llmsBody);
  const llmsLinkCount = hasLlmsTxt ? (llmsBody.match(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g) || []).length : 0;
  const hasLlmsFullTxt = isPlainMarkdown(llmsFullRes);

  const robotsStatus = robotsRes?.resp?.status ?? 0;
  const robotsBody = (robotsRes?.text || '').trim();
  const robotsFound = robotsStatus === 200 && !/^<!doctype html|<html[\s>]/i.test(robotsBody);
  const robotsServerError = robotsStatus >= 500;
  let aiBotPolicies;
  if (robotsFound) {
    aiBotPolicies = parseRobotsForBots(robotsBody);
  } else if (robotsServerError) {
    // RFC 9309 §2.3.1.4: 5xx on robots.txt implies temporary full disallow
    aiBotPolicies = Object.fromEntries(AI_BOTS.map((b) => [b, 'blocked_5xx']));
  } else {
    aiBotPolicies = Object.fromEntries(AI_BOTS.map((b) => [b, 'allowed']));
  }

  const searchBotsAllowed = ['OAI-SearchBot', 'PerplexityBot', 'ChatGPT-User'].filter((b) => aiBotPolicies[b] === 'allowed').length;
  const trainingBotsBlocked = ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended'].filter((b) => aiBotPolicies[b] !== 'allowed');

  let score = 0;
  const gaps = [];
  if (hasLlmsTxt) {
    score += 25;
    if (llmsHasH1 && llmsLinkCount >= 2) score += 10;
    else gaps.push('llms.txt exists but lacks H1 heading or structured Markdown links');
  } else {
    gaps.push('Missing /llms.txt (AI discovery manifest)');
  }
  if (hasLlmsFullTxt) score += 10;
  if (searchBotsAllowed === 3) score += 20;
  else {
    score += Math.round((searchBotsAllowed / 3) * 20);
    gaps.push(robotsServerError ? `robots.txt returned HTTP ${robotsStatus} (RFC 9309 full disallow)` : `robots.txt blocks ${3 - searchBotsAllowed} AI search citation bot(s)`);
  }
  if (schemaTypes.length >= 2) score += 15;
  else if (schemaTypes.length === 1) {
    score += 8;
    gaps.push('Only 1 JSON-LD Schema.org type detected (add Organization/Product/FAQPage)');
  } else {
    gaps.push('No JSON-LD structured data found on homepage');
  }
  if (title && metaDesc) score += 10;
  else gaps.push('Missing <title> or meta description');
  if (canonical && h1Count === 1 && hasMainOrArticle) score += 10;
  else gaps.push('Improve semantic structure (single H1, <main>/<article>, canonical)');

  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

  return {
    url: rawUrl,
    finalUrl: res.finalUrl,
    httpStatus: status,
    ok: true,
    geoScore: score,
    grade,
    hasLlmsTxt,
    llmsTxtValidStructure: llmsHasH1 && llmsLinkCount >= 2,
    llmsTxtLinkCount: llmsLinkCount,
    hasLlmsFullTxt,
    robotsTxtFound: robotsFound,
    aiBotPolicies,
    searchBotsAllowedCount: searchBotsAllowed,
    trainingBotsBlocked,
    schemaTypes,
    hasSemanticMain: hasMainOrArticle,
    h1Count,
    hasCanonical: Boolean(canonical),
    gaps,
    suggestedLlmsTxt: generateDraft && !hasLlmsTxt ? buildSuggestedLlmsTxt(origin, title, metaDesc, navLinks) : null,
  };
}

await Actor.init();
const input = (await Actor.getInput()) || {};
const urls = Array.isArray(input.urls) ? input.urls.filter((u) => typeof u === 'string' && u.trim()) : [];
const generateDraft = input.generateDraft !== false;
const maxConcurrency = Math.min(Math.max(Number(input.maxConcurrency) || 5, 1), 15);
const timeoutMs = Math.min(Math.max(Number(input.timeoutMs) || 12000, 3000), 30000);

if (!urls.length) {
  await Actor.fail('Input "urls" must be a non-empty array of HTTP/HTTPS website URLs.');
}

const results = [];
let idx = 0;

async function worker() {
  while (idx < urls.length) {
    const cur = urls[idx++];
    let row;
    try {
      row = await auditDomain(cur, generateDraft, timeoutMs);
    } catch (err) {
      const msg = String(err?.message || err);
      row = {
        url: cur,
        finalUrl: null,
        httpStatus: 0,
        ok: false,
        geoScore: 0,
        grade: 'F',
        hasLlmsTxt: false,
        hasLlmsFullTxt: false,
        searchBotsAllowedCount: 0,
        gaps: [msg],
        error: msg,
      };
    }
    results.push(row);
    await Actor.pushData(row);
    if (row.ok) {
      try {
        await Actor.charge({ eventName: 'domain-geo-audited', count: 1 });
      } catch {
        // Free / local runs ignore charge
      }
    }
  }
}

await Promise.all(Array.from({ length: Math.min(maxConcurrency, urls.length) }, () => worker()));
const okRows = results.filter((r) => r.ok);
await Actor.setValue('OUTPUT', {
  total: results.length,
  succeeded: okRows.length,
  withLlmsTxt: okRows.filter((r) => r.hasLlmsTxt).length,
  avgGeoScore: okRows.length ? Math.round(okRows.reduce((a, b) => a + b.geoScore, 0) / okRows.length) : 0,
});
await Actor.exit();
