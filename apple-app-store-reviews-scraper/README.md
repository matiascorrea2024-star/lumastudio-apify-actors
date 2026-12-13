# Apple App Store Reviews & Metadata Scraper (Multi-Country)

Ultra-fast, zero-browser iOS App Store review & metadata extractor powered by Apple's official public JSON endpoints (`itunes.apple.com/lookup` and `itunes.apple.com/{country}/rss/customerreviews`).

## Why Use This Actor?
- **40% Lower Cost ($2 / 1,000 reviews):** Pay-Per-Event billing charges strictly per extracted review (`review-scraped` @ `$0.002`). Invalid IDs or empty pages are never billed.
- **Zero Proxies, Zero Blocks, Sub-2-Second Runs:** Runs in `256 MB` RAM with zero headless browser overhead.
- **Multi-Country Sentiment & Competitor Monitoring:** Pull recent 1–5 star reviews across `us`, `gb`, `ca`, `au`, `de`, `fr`, `es`, `br`, `jp`, and 50+ App Store storefronts in one run, enriched with live `averageUserRating`, `userRatingCount`, `bundleId`, `sellerName`, and `primaryGenreName`.
- **AI Agent & n8n Ready:** Outputs clean, flat JSON ideal for LLM sentiment pipelines, bug-spike alerts, ASO research, and competitor teardown dashboards.

---

## Need a Custom n8n / Python / Supabase Data Pipeline?
If your team needs this data synced automatically into Airtable, Supabase, Slack, or a CRM (with zero-duplicate Upserts and scheduled reconciliation), book a fixed-price **24–48h Custom Automation Sprint** (PayPal / Card / Payoneer USD ACH) or test our free idempotent n8n generator:
- **Free n8n Webhook + Deduplication JSON Generator:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/n8n-webhook-dedup-generator.html
- **Fixed-Price 24–48h Automation & Shopify Shield Sprint:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/shopify-shield.html

## Use With AI Agents (Apify MCP Server)

Connect this Actor directly to Claude Desktop, Cursor, Cline, Windsurf, or any MCP-compatible agent using Apify's hosted MCP endpoint:

```text
https://mcp.apify.com/?tools=lunastudio/apple-app-store-reviews-scraper
```

Example MCP client config:
```json
{
  "mcpServers": {
    "apify-apple-app-store-reviews-scraper": {
      "url": "https://mcp.apify.com/?tools=lunastudio/apple-app-store-reviews-scraper"
    }
  }
}
```

## Related LumaStudio Tools & Zero-Upfront Fixes
- **Free Live StoreDoctor Audit & 48h Shopify Fix Sprint ($0 upfront):** https://storedoctor.storedoctor-ai.workers.dev/sprint
- **Zero-Dependency Local MCP Suite (8 Free Tools):** https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- **All 25 LumaStudio Cloud Actors:** https://apify.com/lunastudio

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/apple-app-store-reviews-scraper`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
