# Substack Newsletter Posts & Archive Scraper (Zero-Browser)

Fast, **zero-browser Substack archive and newsletter post extractor** using Substack public archive JSON endpoints with automatic RSS XML fallback. Built for B2B content research, RAG knowledge bases, creator intelligence, and trend monitoring without headless Chrome or proxy overhead.

## Why Use This Actor?
Substack hosts thousands of high-signal industry publications (engineering, AI, SaaS, finance, ecommerce, and macroeconomics), yet scraping them with browsers is slow and resource-heavy. This actor accepts Substack handles (`pragmaticengineer`), subdomains (`lennysnewsletter.substack.com`), or custom domains (`lennysnewsletter.com`), queries the native archive feed first, and gracefully falls back to RSS whenever custom-domain endpoints differ.

## What It Extracts Per Post
- **Core Editorial Metadata:** `title`, `subtitle`, `postUrl`, `authorName`, `publishedAt` (ISO-8601 UTC), and `postId`.
- **Engagement & Paywall Signals:** `audience` (`everyone` vs `only_paid`), `wordCount`, `reactionCount`, `commentCount`, `coverImage`, and `podcastUrl` (when audio is attached).
- **Built-in Filtering:** Filter by `keywords` (case-insensitive match across title/subtitle), toggle `freeOnly: true` to keep publicly readable posts, and cap volume with `maxPostsPerNewsletter`.

## Common Workflows & Integrations
- **RAG & LLM Knowledge Pipelines:** Stream fresh essays from top technical or financial newsletters into vector stores, Notion, or Airtable on a daily schedule.
- **Newsletter & Creator Benchmarking:** Measure publishing cadence, paywall ratio, reaction velocity, and top recurring topics across a niche.
- **AI Agent Research (MCP / CrewAI):** Connect directly via Apify MCP so research agents can query recent newsletter archives on demand.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$2.00 / 1,000 posts** (`$0.002` per extracted post — Pay-Per-Event with zero monthly commitment).
- **Compute Footprint:** Pure HTTP JSON/XML streaming in **256 MB RAM**.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/substack-newsletter-posts-scraper
```

## Sample Output (JSON)
```json
{
  "source": "archive_api",
  "postId": "154829102",
  "title": "How Engineering Teams Measure AI Productivity in Production",
  "subtitle": "Benchmarks and real metrics from 40 software organizations",
  "authorName": "Gergely Orosz",
  "audience": "everyone",
  "wordCount": 3420,
  "reactionCount": 418,
  "commentCount": 52,
  "postUrl": "https://newsletter.pragmaticengineer.com/p/example",
  "publishedAt": "2026-12-01T14:00:00.000Z"
}
```

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/substack-newsletter-posts-scraper`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
