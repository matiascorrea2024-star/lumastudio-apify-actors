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
