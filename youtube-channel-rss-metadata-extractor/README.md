# YouTube Channel RSS, Recent Views & Creator Emails

Zero-browser, zero-API-key YouTube creator vetting and monitoring Actor using official YouTube Atom feeds (`feeds/videos.xml`).

## What It Extracts
`channelId`, `channelName`, `channelUrl`, `recentVideoCount`, `avgRecentViews`, `latestPublishedAt`, `contactEmailsFound[]` (extracted from video descriptions), and `videos[]` (with `videoId`, `title`, `views`, `publishedAt`, `thumbnail`, `descriptionSnippet`).

## Pay-Per-Event Pricing (`$5 / 1,000 channels`)
Billed strictly per resolved channel (`ok: true`). Failed handles or invalid channels are never billed.

---

## Need a Custom n8n / Python / Supabase Data Pipeline?
If your team needs this data synced automatically into Airtable, Supabase, Slack, or a CRM (with zero-duplicate Upserts and scheduled reconciliation), book a fixed-price **24–48h Custom Automation Sprint** (PayPal / Card / Payoneer USD ACH) or test our free idempotent n8n generator:
- **Free n8n Webhook + Deduplication JSON Generator:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/n8n-webhook-dedup-generator.html
- **Fixed-Price 24–48h Automation & Shopify Shield Sprint:** https://matiascorrea2024-star.github.io/lumastudio-seo-tools/shopify-shield.html
