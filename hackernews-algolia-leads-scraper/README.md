# Hacker News Search, Hiring Leads & Show HN Scraper (Algolia API)

Sub-second Hacker News search, startup monitoring, and B2B hiring lead extractor powered by the official Algolia HN Search API (`hn.algolia.com/api/v1`).

## Key Features
- **$1.50 / 1,000 Items (Pay-Per-Event):** Ultra-fast `256 MB` RAM zero-browser execution (`item-extracted` @ `$0.0015`).
- **Built-in Email & URL Extraction:** Automatically parses founder/recruiter contact emails and company links out of `Ask HN: Who is hiring?`, `Seeking freelancer?`, and `Show HN` threads.
- **Ready for AI Agents & n8n Pipelines:** Filter by `story`, `comment`, `show_hn`, or `ask_hn` with clean ISO timestamps and direct HN permalinks.


## What This Actor Extracts
`lunastudio/hackernews-algolia-leads-scraper` runs 100% browserless over lightweight HTTP/JSON endpoints (zero Chromium RAM overhead, fast cold starts, and low compute usage). Every completed record is validated and pushed to the Apify Dataset with structured JSON fields ready for n8n, Make.com, LangChain, CrewAI, or direct CSV/JSON export.

### Typical Use Cases
- **Automated monitoring & lead intelligence:** schedule recurring runs via Apify Schedules or webhooks into Postgres, Airtable, or Google Sheets.
- **AI agent tool-calling & RAG pipelines:** invoke directly from Claude, Cursor, or Cline via Apify MCP with typed dataset output.
- **Bulk QA & compliance auditing:** audit dozens or hundreds of URLs in parallel while paying only for successful results.

### Sample Output Record
```json
{
  "query": "<query>",
  "title": "<title>",
  "author": "<author>",
  "points": "<points>",
  "numComments": "<numComments>",
  "createdAt": "<createdAt>",
  "hnUrl": "<hnUrl>"
}
```

### Pay-Per-Event Pricing Transparency
You are billed **only for successfully extracted items**—failed URLs, timeouts, and empty runs are never charged per-item events.

## Use With AI Agents (Apify MCP Server)

Connect this Actor directly to Claude Desktop, Cursor, Cline, Windsurf, or any MCP-compatible agent using Apify's hosted MCP endpoint:

```text
https://mcp.apify.com/?tools=lunastudio/hackernews-algolia-leads-scraper
```

Example MCP client config:
```json
{
  "mcpServers": {
    "apify-hackernews-algolia-leads-scraper": {
      "url": "https://mcp.apify.com/?tools=lunastudio/hackernews-algolia-leads-scraper"
    }
  }
}
```

## Related LumaStudio Tools & Zero-Upfront Fixes
- **Free Live StoreDoctor Audit & 48h Shopify Fix Sprint ($0 upfront):** https://storedoctor.storedoctor-ai.workers.dev/sprint
- **Zero-Dependency Local MCP Suite (8 Free Tools):** https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- **All 25 LumaStudio Cloud Actors:** https://apify.com/lunastudio
