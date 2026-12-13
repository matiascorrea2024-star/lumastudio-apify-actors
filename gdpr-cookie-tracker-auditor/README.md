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

## Use With AI Agents (Apify MCP Server)

Connect this Actor directly to Claude Desktop, Cursor, Cline, Windsurf, or any MCP-compatible agent using Apify's hosted MCP endpoint:

```text
https://mcp.apify.com/?tools=lunastudio/gdpr-cookie-tracker-auditor
```

Example MCP client config:
```json
{
  "mcpServers": {
    "apify-gdpr-cookie-tracker-auditor": {
      "url": "https://mcp.apify.com/?tools=lunastudio/gdpr-cookie-tracker-auditor"
    }
  }
}
```

## Related LumaStudio Tools & Zero-Upfront Fixes
- **Free Live StoreDoctor Audit & 48h Shopify Fix Sprint ($0 upfront):** https://storedoctor.storedoctor-ai.workers.dev/sprint
- **Zero-Dependency Local MCP Suite (8 Free Tools):** https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- **All 25 LumaStudio Cloud Actors:** https://apify.com/lunastudio

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/gdpr-cookie-tracker-auditor`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
