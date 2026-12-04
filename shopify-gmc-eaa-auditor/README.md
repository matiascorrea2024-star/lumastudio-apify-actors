# Shopify GMC Schema, EU EAA & Mobile LCP Bulk Auditor

Fast, SSRF-safe, **zero-browser** bulk technical auditor for Shopify and ecommerce storefronts—ideal for Shopify agencies, B2B lead enrichment, compliance teams, and AI agents via Apify MCP Server.

## What It Checks Per Store URL
- **Google Merchant Center JSON-LD:** parses real JSON-LD blocks for `Product`, `Offer` pricing, `MerchantReturnPolicy`, `OfferShippingDetails`, GTIN/SKU identifiers, and syntax errors.
- **EU EAA & WCAG 2.2 AA Static Signals:** checks `<html lang>`, exact numeric viewport zoom locks (`user-scalable=no` / `maximum-scale <= 1`), missing `<img>` `alt`, unnamed `<button>` elements, Accessibility Statement links, and third-party JS overlay scripts.
- **Mobile Hero LCP Speed Bottlenecks:** flags above-the-fold `loading="lazy"` hero images, missing `fetchpriority="high"` / preloads, and render-blocking `<head>` scripts.

Users are only billed on successful (`ok: true`) audits.

## Companion Tools
- Free Browser-Local Hub: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/
- Shopify GMC & Speed Fix Kit: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/merchantschema/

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
