# Website Contact Email, Phone, Social & Tech Stack Extractor

Fast, SSRF-safe **zero-browser** B2B lead enrichment Actor for sales teams, agencies, n8n/Make workflows, and AI agents (Apify MCP ready).

## What It Extracts Per Website
- Public business email addresses from `mailto:` links and visible page text (filters `noreply`, Sentry, image filenames, and placeholder domains)
- Normalized deduplicated `tel:` phone numbers
- Social profiles: LinkedIn, X/Twitter, Instagram, Facebook, YouTube, TikTok, GitHub
- Prioritized same-origin `/contact` / `/impressum` follow-up (falling back to `/about`) when no email appears on the homepage
- Structural CMS & Commerce stack detection (Shopify, WordPress, WooCommerce, Webflow, Next.js, Framer, Wix, Squarespace, HubSpot, Klaviyo, Stripe)

Users are only billed on successful (`ok: true`) extractions (`$10 / 1,000` websites).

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
