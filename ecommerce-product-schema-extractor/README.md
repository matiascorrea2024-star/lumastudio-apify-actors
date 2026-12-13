# Universal Ecommerce Product & Price Extractor

Ultra-fast, **zero-browser**, SSRF-safe product structured-data extractor for **Shopify, WooCommerce, BigCommerce, Magento, and custom stores**.

## Extracted Fields
- **Core Product Data:** `name`, `brand`, `sku`, `gtin` (GTIN-8/12/13/14/ISBN), `mpn`, `description`, `images[]`, `canonical`, `platform`.
- **Pricing & Availability:** `price`, `maxPrice`, `currency`, `availability` (`InStock`, `OutOfStock`, `PreOrder`, `BackOrder`), `variantCount`.
- **Trust & GMC Signals:** `ratingValue`, `reviewCount`, `hasShippingDetails`, `hasReturnPolicy`, `hasProductJsonLd`.

## Pay-Per-Event Pricing
Billed only on completed HTTP 2xx/3xx extractions (`ok: true`). Blocked/404/failed URLs are never billed.


## What This Actor Extracts
`lunastudio/ecommerce-product-schema-extractor` runs 100% browserless over lightweight HTTP/JSON endpoints (zero Chromium RAM overhead, fast cold starts, and low compute usage). Every completed record is validated and pushed to the Apify Dataset with structured JSON fields ready for n8n, Make.com, LangChain, CrewAI, or direct CSV/JSON export.

### Typical Use Cases
- **Automated monitoring & lead intelligence:** schedule recurring runs via Apify Schedules or webhooks into Postgres, Airtable, or Google Sheets.
- **AI agent tool-calling & RAG pipelines:** invoke directly from Claude, Cursor, or Cline via Apify MCP with typed dataset output.
- **Bulk QA & compliance auditing:** audit dozens or hundreds of URLs in parallel while paying only for successful results.

### Sample Output Record
```json
{
  "url": "<url>",
  "platform": "<platform>",
  "name": "<name>",
  "price": "<price>",
  "currency": "<currency>",
  "availability": "<availability>",
  "hasProductJsonLd": "<hasProductJsonLd>"
}
```

### Pay-Per-Event Pricing Transparency
You are billed **only for successfully extracted items**—failed URLs, timeouts, and empty runs are never charged per-item events.

## Use With AI Agents (Apify MCP Server)

Connect this Actor directly to Claude Desktop, Cursor, Cline, Windsurf, or any MCP-compatible agent using Apify's hosted MCP endpoint:

```text
https://mcp.apify.com/?tools=lunastudio/ecommerce-product-schema-extractor
```

Example MCP client config:
```json
{
  "mcpServers": {
    "apify-ecommerce-product-schema-extractor": {
      "url": "https://mcp.apify.com/?tools=lunastudio/ecommerce-product-schema-extractor"
    }
  }
}
```

## Related LumaStudio Tools & Zero-Upfront Fixes
- **Free Live StoreDoctor Audit & 48h Shopify Fix Sprint ($0 upfront):** https://storedoctor.storedoctor-ai.workers.dev/sprint
- **Zero-Dependency Local MCP Suite (8 Free Tools):** https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- **All 25 LumaStudio Cloud Actors:** https://apify.com/lunastudio

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/ecommerce-product-schema-extractor`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
