# XML Sitemap Extractor & HTTP Status / Broken Links Auditor

High-speed, SSRF-safe zero-browser technical SEO auditor built for site migrations, agencies, and AI agents (Apify MCP ready).

## Features
- Namespace-agnostic XML parser expanding both standard `sitemap.xml` files and nested `<sitemapindex>` files (up to 30 child sitemaps)
- Automatic URL deduplication so duplicate `<loc>` entries are never double-checked or double-billed
- Audits every URL with `HEAD` (auto-falling back to bounded `GET` on HTTP 403/405/501)
- Flags `OK`, `REDIRECT_TO_200`, `BROKEN` (404/410/500), and `ERROR` alongside exact final destination URL and TTFB latency in milliseconds

Billed strictly on completed URL checks (`$10 / 1,000` URLs).
