# Fast Shopify Store Full Product Catalog Scraper

Ultra-fast, **zero-browser** (256 MB RAM) Shopify catalog scraper extracting paginated `/products.json` feeds in seconds.

## Extracted Per Product
`productId`, `handle`, `url`, `title`, `vendor`, `productType`, `price`, `maxPrice`, `compareAtPrice`, `inStock`, `inStockVariants`, `variantCount`, `skus[]`, `tags[]`, `images[]`, `publishedAt`, `updatedAt`, and clean text `description`.

## Pay-Per-Event Pricing (`$3 / 1,000 products`)
Billed strictly per extracted product (`$0.003` each). Non-Shopify or blocked stores are never billed.

## Transparent Pricing & Zero-Browser Efficiency
- **Rate:** $3.00 / 1,000 products (`$0.003/product`) (Pay-Per-Event — zero monthly subscription required).
- **Footprint:** Lightweight HTTP/JSON architecture running in **256 MB RAM** (minimal platform compute cost).

## Connect to AI Agents (Claude / Cursor / MCP)
Use directly via the official Apify MCP Server:
```text
https://mcp.apify.com/?tools=lunastudio/shopify-store-catalog-json-scraper
```

## Sample Output (JSON)
```json
{"store":"allbirds.com","title":"Tree Runner","price":"98.00","available":true,"sku":"TR-10"}
```


## What This Actor Extracts
`lunastudio/shopify-store-catalog-json-scraper` runs 100% browserless over lightweight HTTP/JSON endpoints (zero Chromium RAM overhead, fast cold starts, and low compute usage). Every completed record is validated and pushed to the Apify Dataset with structured JSON fields ready for n8n, Make.com, LangChain, CrewAI, or direct CSV/JSON export.

### Typical Use Cases
- **Automated monitoring & lead intelligence:** schedule recurring runs via Apify Schedules or webhooks into Postgres, Airtable, or Google Sheets.
- **AI agent tool-calling & RAG pipelines:** invoke directly from Claude, Cursor, or Cline via Apify MCP with typed dataset output.
- **Bulk QA & compliance auditing:** audit dozens or hundreds of URLs in parallel while paying only for successful results.

### Sample Output Record
```json
{
  "storeOrigin": "<storeOrigin>",
  "title": "<title>",
  "price": "<price>",
  "compareAtPrice": "<compareAtPrice>",
  "inStock": "<inStock>",
  "vendor": "<vendor>",
  "url": "<url>"
}
```

### Pay-Per-Event Pricing Transparency
You are billed **only for successfully extracted items**—failed URLs, timeouts, and empty runs are never charged per-item events.
