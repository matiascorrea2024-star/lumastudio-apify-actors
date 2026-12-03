# Bulk Open Graph, Canonical, Robots.txt & Sitemap SEO Auditor

Ultra-fast, SSRF-safe zero-browser SEO & social metadata auditor for agencies, site migrations, and AI agents (Apify MCP ready).

## Features
- Title & meta description character length validation
- Resolved canonical check (`self`, `mismatch`, `duplicate`, `invalid`, `missing`)
- Resolved Open Graph (`og:title`, `og:description`, `og:image`) and `twitter:card` check
- `meta robots` & `X-Robots-Tag` `noindex` detection
- RFC-9309 `/robots.txt` parser (with `Allow: /` override + declared `Sitemap:` list) and `HEAD /sitemap.xml` check with bounded concurrent deduplication
- JSON-LD `@type` extraction and syntax error detection

Users are only billed on successful (`ok: true`) audits. Companion browser tools: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/
