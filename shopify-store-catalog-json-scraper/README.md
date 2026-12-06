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
