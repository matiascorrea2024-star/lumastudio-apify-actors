# Google Play Store Reviews & App Metadata Scraper (Multi-Country)

Fast, zero-browser Android Google Play Store review and metadata extractor running in `256 MB` RAM with zero proxy overhead.

## Key Features
- **40% Lower Cost ($2 / 1,000 reviews):** Pay-Per-Event billing (`review-scraped` @ `$0.002`) — invalid IDs or failed lookups are never billed.
- **Full Developer Reply & Version Tracking:** Extracts `reviewId`, `author`, `rating`, `content`, `thumbsUp`, `version`, `replyContent`, `repliedAt`, `publishedAt`, and live app metadata (`appTitle`, `developer`, `score`, `ratings`, `installs`, `genre`).
- **Built for ASO, Sentiment Analysis & n8n Pipelines:** Multi-country targeting + star-rating filtering (`minRating..maxRating`) for real-time 1-star bug alerts and competitor monitoring.


## What This Actor Extracts
`lunastudio/google-play-reviews-scraper` runs 100% browserless over lightweight HTTP/JSON endpoints (zero Chromium RAM overhead, fast cold starts, and low compute usage). Every completed record is validated and pushed to the Apify Dataset with structured JSON fields ready for n8n, Make.com, LangChain, CrewAI, or direct CSV/JSON export.

### Typical Use Cases
- **Automated monitoring & lead intelligence:** schedule recurring runs via Apify Schedules or webhooks into Postgres, Airtable, or Google Sheets.
- **AI agent tool-calling & RAG pipelines:** invoke directly from Claude, Cursor, or Cline via Apify MCP with typed dataset output.
- **Bulk QA & compliance auditing:** audit dozens or hundreds of URLs in parallel while paying only for successful results.

### Sample Output Record
```json
{
  "appTitle": "<appTitle>",
  "country": "<country>",
  "rating": "<rating>",
  "version": "<version>",
  "content": "<content>",
  "thumbsUp": "<thumbsUp>",
  "author": "<author>",
  "publishedAt": "<publishedAt>"
}
```

### Pay-Per-Event Pricing Transparency
You are billed **only for successfully extracted items**—failed URLs, timeouts, and empty runs are never charged per-item events.

## Use With AI Agents (Apify MCP Server)

Connect this Actor directly to Claude Desktop, Cursor, Cline, Windsurf, or any MCP-compatible agent using Apify's hosted MCP endpoint:

```text
https://mcp.apify.com/?tools=lunastudio/google-play-reviews-scraper
```

Example MCP client config:
```json
{
  "mcpServers": {
    "apify-google-play-reviews-scraper": {
      "url": "https://mcp.apify.com/?tools=lunastudio/google-play-reviews-scraper"
    }
  }
}
```

## Related LumaStudio Tools & Zero-Upfront Fixes
- **Free Live StoreDoctor Audit & 48h Shopify Fix Sprint ($0 upfront):** https://storedoctor.storedoctor-ai.workers.dev/sprint
- **Zero-Dependency Local MCP Suite (8 Free Tools):** https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- **All 25 LumaStudio Cloud Actors:** https://apify.com/lunastudio
