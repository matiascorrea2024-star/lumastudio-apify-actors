# GDPR Pre-Consent Cookie, CMP & Third-Party Tracker Auditor

Fast, SSRF-safe zero-browser GDPR & ePrivacy pre-consent compliance scanner built for EU agencies, privacy consultants, and AI agents (Apify MCP ready).

## Features
- Captures HTTP `Set-Cookie` headers across the entire redirect chain prior to user consent (`Secure`, `HttpOnly`, `SameSite`, tracking cookie classification)
- Script & DOM-container verified Consent Management Platform detection (OneTrust, Cookiebot, Didomi, Usercentrics, Complianz, Axeptio, Quantcast, Iubenda, Shopify Privacy — zero copy false positives)
- Detects initial-HTML third-party trackers (GA4/GTM, Meta Pixel, TikTok Pixel, Hotjar, Clarity, LinkedIn, Klaviyo, HubSpot, Pinterest) and verifies explicit Google Consent Mode v2 `"denied"` defaults
- Outputs clear `LOW / MEDIUM / HIGH` pre-consent risk summary; billed only on successful (`ok: true`) audits

Companion browser-local checklist & tools: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/gdpr-cookie-consent-audit-checklist.html

---

## Managed Remediation & White-Label Implementation

This tool automates technical diagnostics at scale. If your scan surfaces critical compliance gaps, broken structured data, or checkout friction—and your engineering team lacks bandwidth to patch production code—LunaStudio provides fixed-scope turnkey remediation within 24 to 48 hours.

### Production Fix Scopes (Shopify Liquid, Headless & Custom Web)
* **EU EAA / WCAG 2.2 AA Code Remediation:** Keyboard navigation traps, dynamic ARIA states in slide-out carts/drawers, focus management, and contrast tokens patched directly in theme code (no superficial overlay widgets).
* **Google Merchant Center (GMC) & AI Search (GEO) Schema:** Resolution of price/availability microdata mismatches, JSON-LD `Product` graph repairs, `robots.txt` / `llms.txt` configuration, and broken sitemap links affecting crawl budget.
* **GDPR & Consent Mode v2 Alignment:** Pre-consent tracker blocking and tag firing sequence fixes.

### Execution & Billing Options ($0 Upfront)
1. **Direct Priority Sprint (24-48h SLA | $79 GMC Schema Rescue / $250 Full Sprint):** Installed on an unpublished duplicate theme first — pay only after validation passes (Payoneer USD ACH / Corporate Card / PayPal):
   https://storedoctor.storedoctor-ai.workers.dev/sprint
2. **Self-Serve 4-File StoreDoctor Pack ($29 One-Time):** Run a free live audit at:
   https://storedoctor.storedoctor-ai.workers.dev/

*For multi-store agency batches or custom n8n/MCP monitoring pipelines, initiate contact via the technical brief link above.*
