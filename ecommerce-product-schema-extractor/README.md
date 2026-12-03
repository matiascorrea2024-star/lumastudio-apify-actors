# Universal Ecommerce Product & Price Extractor

Ultra-fast, **zero-browser**, SSRF-safe product structured-data extractor for **Shopify, WooCommerce, BigCommerce, Magento, and custom stores**.

## Extracted Fields
- **Core Product Data:** `name`, `brand`, `sku`, `gtin` (GTIN-8/12/13/14/ISBN), `mpn`, `description`, `images[]`, `canonical`, `platform`.
- **Pricing & Availability:** `price`, `maxPrice`, `currency`, `availability` (`InStock`, `OutOfStock`, `PreOrder`, `BackOrder`), `variantCount`.
- **Trust & GMC Signals:** `ratingValue`, `reviewCount`, `hasShippingDetails`, `hasReturnPolicy`, `hasProductJsonLd`.

## Pay-Per-Event Pricing
Billed only on completed HTTP 2xx/3xx extractions (`ok: true`). Blocked/404/failed URLs are never billed.
