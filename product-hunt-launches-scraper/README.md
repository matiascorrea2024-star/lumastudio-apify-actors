# Product Hunt Daily Launches & Maker Feed Scraper (Zero-Browser)

Lightweight, **zero-browser Product Hunt launch extractor** designed for VC deal-flow teams, B2B SaaS growth marketers, developer-tool scouts, and AI trend-monitoring workflows. Extracts structured launch titles, taglines, maker names, publication timestamps, and canonical Product Hunt links in under 2 seconds.

## Why Use This Actor?
Tracking daily software launches on Product Hunt manually takes hours each week, while browser-based scrapers frequently stall on heavy client-side hydration and consume high compute credits. This actor parses Product Hunt's official public Atom/RSS feed cleanly in **256 MB RAM**, supports keyword filtering (`keywords`) to isolate specific verticals (AI agents, Shopify apps, DevTools, Fintech, Analytics), and caps result size via `maxLaunches`.

## What It Extracts Per Launch
- **Launch Identity:** Product `title`, short `tagline` / summary, canonical Product Hunt `url`, and unique entry `id`.
- **Maker & Timing:** `author` / maker attribution and normalized ISO-8601 `publishedAt` timestamp.
- **Category & Topic Filtering:** Optional `keywords` array filters incoming launches so downstream webhooks receive only high-relevance SaaS products.

## Common Workflows & Integrations
- **VC & Angel Deal-Flow Automation (n8n / Airtable / Notion):** Schedule daily runs to pipe newly launched AI or developer-tool startups into an Airtable CRM automatically.
- **SaaS Partnership & B2B Outreach:** Spot newly launched Shopify, Notion, or Slack integrations the same day they go live.
- **Autonomous Research Agents (MCP / CrewAI):** Connect via Apify MCP so AI assistants can summarize today's Product Hunt launches in real time.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$2.00 / 1,000 launches** (`$0.002` per extracted launch — zero monthly subscription).
- **Compute Footprint:** Pure XML/HTTP parser running in **256 MB RAM**.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/product-hunt-launches-scraper
```

## Sample Output (JSON)
```json
{
  "id": "tag:www.producthunt.com,2005:Post/984120",
  "title": "StoreDoctor AI",
  "tagline": "Automated Shopify GMC Schema, GEO llms.txt & EU EAA compliance compiler",
  "author": "Matias Correa",
  "url": "https://www.producthunt.com/posts/storedoctor-ai",
  "publishedAt": "2026-12-06T08:01:00.000Z"
}
```
