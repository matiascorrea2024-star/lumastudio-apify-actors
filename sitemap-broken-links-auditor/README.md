# XML Sitemap Extractor & HTTP Status / Broken Links Auditor

High-speed, SSRF-safe zero-browser technical SEO auditor built for site migrations, agencies, and AI agents (Apify MCP ready).

## Features
- Namespace-agnostic XML parser expanding both standard `sitemap.xml` files and nested `<sitemapindex>` files (up to 30 child sitemaps)
- Automatic URL deduplication so duplicate `<loc>` entries are never double-checked or double-billed
- Audits every URL with `HEAD` (auto-falling back to bounded `GET` on HTTP 403/405/501)
- Flags `OK`, `REDIRECT_TO_200`, `BROKEN` (404/410/500), and `ERROR` alongside exact final destination URL and TTFB latency in milliseconds

Billed strictly on completed URL checks (`$10 / 1,000` URLs).

---

## Managed Remediation & White-Label Implementation

This tool automates technical diagnostics at scale. If your scan surfaces critical compliance gaps, broken structured data, or checkout friction—and your engineering team lacks bandwidth to patch production code—LunaStudio provides fixed-scope turnkey remediation within 24 to 48 hours.

### Production Fix Scopes (Shopify Liquid, Headless & Custom Web)
* **EU EAA / WCAG 2.2 AA Code Remediation:** Keyboard navigation traps, dynamic ARIA states in slide-out carts/drawers, focus management, and contrast tokens patched directly in theme code (no superficial overlay widgets).
* **Google Merchant Center (GMC) & AI Search (GEO) Schema:** Resolution of price/availability microdata mismatches, JSON-LD `Product` graph repairs, `robots.txt` / `llms.txt` configuration, and broken sitemap links affecting crawl budget.
* **GDPR & Consent Mode v2 Alignment:** Pre-consent tracker blocking and tag firing sequence fixes.

### Execution & Billing Options
1. **Direct Priority Sprint (24-48h SLA | Agency White-Label Available):** View technical scopes and request a direct corporate invoice (USD ACH / Card via Payoneer) at:
   https://matiascorrea2024-star.github.io/lumastudio-seo-tools/shopify-shield.html
2. **Marketplace Escrow Checkout (Scoped Tiers: $45 / $125 / $295):** Order directly through our verified Fiverr engineering profile:
   https://www.fiverr.com/matiascorreaxls/fix-shopify-wcag-and-eu-eaa-accessibility-bugs

*For multi-store agency batches or custom n8n/MCP monitoring pipelines, initiate contact via the technical brief link above.*
