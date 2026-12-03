# llms.txt & AI Search (GEO) Readiness Auditor

Ultra-fast, **zero-browser**, SSRF-hardened **Generative Engine Optimization (GEO)** and AI Search readiness auditor built for SEO agencies, SaaS teams, and AI agents.

## What It Audits Per Domain
- **`/llms.txt` & `/llms-full.txt` validation:** detects real Markdown manifests (rejects soft-404 HTML fallback pages), checks H1 + Markdown link structure.
- **10 AI Crawler `robots.txt` policies (RFC 9309):** `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `anthropic-ai`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended`, `CCBot`, and `Bytespider`.
- **Structured Data & Semantic HTML:** extracts all JSON-LD `@type` entities (`Organization`, `Product`, `FAQPage`, `Article`, etc.), `<main>`/`<article>`, single `<h1>`, and canonical URL.
- **GEO Score (0–100, Grade A–F) + Actionable Gaps + Auto-Generated Starter `llms.txt`** when missing.

## Pay-Per-Event Pricing
Billed only on completed successful domain audits (`ok: true`, HTTP 2xx/3xx). Failed/blocked/unreachable URLs are never charged.
