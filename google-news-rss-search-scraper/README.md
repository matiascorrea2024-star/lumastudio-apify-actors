# Fast Google News Search Scraper (Multi-Country & Time Filter)

Zero-browser, sub-second Google News search & media monitoring Actor powered by Google News RSS (`news.google.com/rss/search`).

## Why Use This Actor?
- **Lowest Cost in Category ($1.50 / 1,000 articles):** Pay-Per-Event billing (`article-scraped` @ `$0.0015`) — empty queries are never billed.
- **Zero Proxies, Zero Browser Overhead:** Runs in `256 MB` RAM with built-in time filters (`1h`, `1d`, `7d`, `30d`, `all`) and multi-country / multi-language editions.
- **AI Research, PR & Trading Ready:** Extracts clean headline, publisher name, publisher homepage URL, ISO-8601 `publishedAt`, Google News article link, and stripped text snippet for n8n, LangChain, PR monitoring, and market sentiment agents.


## What This Actor Extracts
`lunastudio/google-news-rss-search-scraper` runs 100% browserless over lightweight HTTP/JSON endpoints (zero Chromium RAM overhead, fast cold starts, and low compute usage). Every completed record is validated and pushed to the Apify Dataset with structured JSON fields ready for n8n, Make.com, LangChain, CrewAI, or direct CSV/JSON export.

### Typical Use Cases
- **Automated monitoring & lead intelligence:** schedule recurring runs via Apify Schedules or webhooks into Postgres, Airtable, or Google Sheets.
- **AI agent tool-calling & RAG pipelines:** invoke directly from Claude, Cursor, or Cline via Apify MCP with typed dataset output.
- **Bulk QA & compliance auditing:** audit dozens or hundreds of URLs in parallel while paying only for successful results.

### Sample Output Record
```json
{
  "query": "<query>",
  "title": "<title>",
  "publisher": "<publisher>",
  "publishedAt": "<publishedAt>",
  "googleNewsUrl": "<googleNewsUrl>"
}
```

### Pay-Per-Event Pricing Transparency
You are billed **only for successfully extracted items**—failed URLs, timeouts, and empty runs are never charged per-item events.

## Use With AI Agents (Apify MCP Server)

Connect this Actor directly to Claude Desktop, Cursor, Cline, Windsurf, or any MCP-compatible agent using Apify's hosted MCP endpoint:

```text
https://mcp.apify.com/?tools=lunastudio/google-news-rss-search-scraper
```

Example MCP client config:
```json
{
  "mcpServers": {
    "apify-google-news-rss-search-scraper": {
      "url": "https://mcp.apify.com/?tools=lunastudio/google-news-rss-search-scraper"
    }
  }
}
```

## Related LumaStudio Tools & Zero-Upfront Fixes
- **Free Live StoreDoctor Audit & 48h Shopify Fix Sprint ($0 upfront):** https://storedoctor.storedoctor-ai.workers.dev/sprint
- **Zero-Dependency Local MCP Suite (8 Free Tools):** https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- **All 25 LumaStudio Cloud Actors:** https://apify.com/lunastudio
