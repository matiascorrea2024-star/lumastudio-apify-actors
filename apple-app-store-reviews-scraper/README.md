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
