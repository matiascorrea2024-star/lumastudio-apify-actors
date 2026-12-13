# Remote Jobs Multi-Board Scraper (RemoteOK, Remotive, Himalayas & Arbeitnow)

Ultra-fast, deduplicated remote jobs aggregator powered by 4 official public JSON APIs (`remoteok.com`, `remotive.com`, `himalayas.app`, `arbeitnow.com`).

## Why Use This Actor?
- **4 Remote Job Boards in 1 Call ($2 / 1,000 jobs):** Pay-Per-Event billing (`job-extracted` @ `$0.002`) with automatic cross-board deduplication.
- **Zero Proxies, Zero Headless Browser:** Completes in under 3 seconds in `256 MB` RAM.
- **Clean Normalized Output:** Standardized `source`, `title`, `company`, `companyLogo`, `location`, `tags`, `salaryMin`, `salaryMax`, `currency`, `publishedAt`, and direct `applyUrl` — ideal for AI job boards, recruiting agencies, n8n pipelines, and sales hiring-signal alerts.

---

## Need a Custom n8n / Python / Supabase Data Pipeline?
If your team needs this data synced automatically into Airtable, Supabase, Slack, or a CRM (with zero-duplicate Upserts and scheduled reconciliation), book a fixed-price **24–48h Custom Automation Sprint** (PayPal / Card / Payoneer USD ACH) or test our free idempotent n8n generator:
- **Free n8n Webhook + Deduplication JSON Generator:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/n8n-webhook-dedup-generator.html
- **Fixed-Price 24–48h Automation & Shopify Shield Sprint:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/shopify-shield.html

## Transparent Pricing & Zero-Browser Efficiency
- **Rate:** $2.00 / 1,000 jobs (`$0.002/job`) (Pay-Per-Event — zero monthly subscription required).
- **Footprint:** Lightweight HTTP/JSON architecture running in **256 MB RAM** (minimal platform compute cost).

## Connect to AI Agents (Claude / Cursor / MCP)
Use directly via the official Apify MCP Server:
```text
https://mcp.apify.com/?tools=lunastudio/remote-jobs-multi-board-aggregator
```

## Sample Output (JSON)
```json
{"board":"remotive","company":"Acme","title":"Python Automation Engineer","salary":"$90k-$120k","url":"https://..."}
```

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/remote-jobs-multi-board-aggregator`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
