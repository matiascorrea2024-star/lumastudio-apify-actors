# SaaS Pricing Page Monitor & Change Fingerprint Extractor

Zero-browser **SaaS competitive intelligence and pricing tracker** built for product marketing teams, RevOps analysts, VC researchers, and n8n/Slack alert workflows. Extracts visible plan names, currency amounts, billing intervals, and a deterministic `pricingFingerprint` SHA-256 hash so you can detect competitor price changes automatically.

## Why Use This Actor?
Manually checking competitor pricing pages every week is tedious and error-prone, while full headless-browser screenshot monitors are expensive and noisy whenever minor marketing banners change. This actor parses server-rendered pricing HTML directly in **256 MB RAM**, normalizes detected price points (`$0`, `$10`, `$20`, `/mo`, `/yr`), extracts tier labels, and computes a stable `pricingFingerprint` specifically designed for automated diffing.

## What It Extracts Per Pricing URL
- **Normalized Price Points:** All detected currency values (`USD`, `EUR`, `GBP`) paired with billing cadence indicators (`monthly`, `annual`, `seat`, `one-time`, `custom`).
- **Tier & Feature Signals:** Plan headings (`Free`, `Starter`, `Pro`, `Team`, `Enterprise`), free-trial indicators, and enterprise contact-sales flags.
- **Deterministic `pricingFingerprint`:** A compact hash of extracted prices and plan structure so n8n, Zapier, Make, or GitHub Actions can trigger instant Slack/email alerts only when real pricing changes occur.
- **HTTP Metadata:** Final canonical URL, HTTP status code, page title, and UTC timestamp (`checkedAt`).

## Common Workflows & Integrations
- **Daily Competitor Alerting (n8n / Slack / Airtable):** Schedule daily runs against 10–100 competitor `/pricing` URLs and compare `pricingFingerprint` against your previous snapshot.
- **SaaS Market Benchmarking:** Track packaging shifts (seat-based vs usage-based pricing, free-tier removals, annual discounts) across an entire vertical.
- **AI Research Agents (MCP):** Let Claude, Cursor, or LangChain inspect live competitor pricing tables without launching a browser.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$2.00 / 1,000 pricing pages** (`$0.002` per successfully audited URL — no monthly subscription).
- **Compute Footprint:** Lightweight HTTP/HTML parser running in **256 MB RAM**.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/pricing-page-saas-monitor
```

## Sample Output (JSON)
```json
{
  "ok": true,
  "url": "https://linear.app/pricing",
  "httpStatus": 200,
  "pageTitle": "Pricing – Linear",
  "detectedPrices": ["$0", "$10", "$16"],
  "hasFreeTier": true,
  "hasEnterpriseTier": true,
  "pricingFingerprint": "9c4e7a2b1d80f6c3",
  "checkedAt": "2026-12-06T06:00:00.000Z"
}
```

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/pricing-page-saas-monitor`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
