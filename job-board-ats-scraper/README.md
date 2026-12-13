# Greenhouse, Lever & Ashby ATS Job Board Scraper

Zero-browser, ultra-reliable job scraper reading official public JSON feeds from **Greenhouse**, **Lever**, and **Ashby** — built for recruiting agencies, AI job agents, and B2B hiring-signal lead generation.

## Input Examples
- `greenhouse:stripe` or `https://boards.greenhouse.io/stripe`
- `lever:netflix` or `https://jobs.lever.co/netflix`
- `ashby:linear` or `https://jobs.ashbyhq.com/linear`

## Pay-Per-Event Pricing (`$3 / 1,000 jobs`)
Billed strictly per emitted job (`$0.003` each). Failed or invalid boards are never billed.

---

## Need a Custom n8n / Python / Supabase Data Pipeline?
If your team needs this data synced automatically into Airtable, Supabase, Slack, or a CRM (with zero-duplicate Upserts and scheduled reconciliation), book a fixed-price **24–48h Custom Automation Sprint** (PayPal / Card / Payoneer USD ACH) or test our free idempotent n8n generator:
- **Free n8n Webhook + Deduplication JSON Generator:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/n8n-webhook-dedup-generator.html
- **Fixed-Price 24–48h Automation & Shopify Shield Sprint:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/shopify-shield.html

## Transparent Pricing & Zero-Browser Efficiency
- **Rate:** $3.00 / 1,000 jobs (`$0.003/job`) (Pay-Per-Event — zero monthly subscription required).
- **Footprint:** Lightweight HTTP/JSON architecture running in **256 MB RAM** (minimal platform compute cost).

## Connect to AI Agents (Claude / Cursor / MCP)
Use directly via the official Apify MCP Server:
```text
https://mcp.apify.com/?tools=lunastudio/job-board-ats-scraper
```

## Sample Output (JSON)
```json
{"ats":"greenhouse","company":"stripe","title":"Backend Engineer","location":"Remote","url":"https://boards.greenhouse.io/..."}
```

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/job-board-ats-scraper`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
