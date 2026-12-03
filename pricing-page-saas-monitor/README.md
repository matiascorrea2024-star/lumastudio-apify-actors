# SaaS Pricing Page Extractor & Change Monitor

Zero-browser competitive intelligence Actor designed for **n8n, Make, Zapier, and AI agents** tracking SaaS & software competitor pricing.

## What It Extracts
- **Structured Prices:** currency (`USD`, `EUR`, `GBP`, `CAD`, `AUD`, etc.), numeric amount (excluding `$100M` / `$50B` valuation shorthand), billing cycle (`monthly`, `annual`, `one-time`, `weekly`), and min/max paid prices.
- **Plan Tiers:** individual card heading, tier prices, free-tier & custom-enterprise flags, and primary CTA label.
- **Monetization Flags:** `hasFreeTrial`, `hasFreemium`, `hasAnnualDiscount`, `hasEnterpriseTier`, `hasOneTimeOption`.
- **Change Detection:** deterministic 16-char SHA-256 `pricingFingerprint` — compare against yesterday's run to trigger instant Slack/email alerts whenever a competitor changes pricing.

## Pay-Per-Event Pricing
Billed only on completed successful page extractions (`ok: true`, HTTP 2xx/3xx). Failed/blocked URLs are never charged.
