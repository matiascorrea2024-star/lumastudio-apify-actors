# RSS & Atom Multi-Feed News Aggregator (Zero-Browser)

Ultra-fast, **zero-browser RSS 2.0 and Atom XML feed aggregator** built for AI RAG pipelines, automated industry newsletters, competitive news monitoring, and n8n/Make content workflows. Ingests dozens of blog, changelog, and news feeds concurrently, deduplicates entries by canonical link, filters by topic keywords, and outputs clean normalized JSON.

## Why Use This Actor?
Engineering blogs, regulatory agencies, Shopify/SaaS changelogs, and niche media outlets publish structured RSS and Atom feeds — yet combining mixed RSS 2.0, RDF, and Atom namespaces cleanly requires custom XML parsing, CDATA stripping, date normalization, and URL deduplication. This lightweight Node.js actor handles all feed dialects in **256 MB RAM** with zero browser overhead.

## Key Features
- **Universal RSS 2.0 & Atom Support:** Automatically parses `<item>` (RSS) and `<entry>` (Atom) nodes, extracts clean titles, canonical links, authors, categories/tags, stripped plain-text summaries, and normalized ISO-8601 `publishedAt` dates.
- **Deduplication & Chronological Sorting:** Merges multiple `feedUrls` into one deduplicated timeline sorted newest-first.
- **Keyword & Recency Filtering:** Filter combined feeds using optional `keywords` and cap items per feed (`maxItemsPerFeed`) to keep downstream LLM token costs tight.

## Common Workflows & Integrations
- **Daily AI Digest & Newsletter Automation (n8n / Slack / Email):** Aggregate 20 industry feeds every morning, filter by product keywords, and feed the structured JSON into an LLM summarizer.
- **RAG & Knowledge-Base Ingestion:** Keep technical documentation, security advisories, and framework release notes continuously indexed in Supabase, Pinecone, or Notion.
- **AI Agent Live Research (MCP / LangChain):** Give Claude or Cursor instant access to curated RSS/Atom feeds via Apify MCP.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$2.00 / 1,000 items** (`$0.002` per deduplicated article — Pay-Per-Event, zero monthly subscription).
- **Compute Footprint:** Lightweight XML parser running in **256 MB RAM**.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/rss-atom-news-feed-aggregator
```

## Sample Output (JSON)
```json
{
  "feedUrl": "https://github.blog/feed/",
  "title": "Shipping faster with deterministic CI pipelines",
  "link": "https://github.blog/engineering/shipping-faster-ci/",
  "author": "GitHub Engineering",
  "publishedAt": "2026-12-05T16:00:00.000Z",
  "summary": "How engineering teams reduce build variance and cut feedback loops in half."
}
```
