# Shopify GMC Schema, EU EAA & Mobile LCP Bulk Auditor

Fast, SSRF-safe, **zero-browser** bulk technical auditor for Shopify and ecommerce storefronts—ideal for Shopify agencies, B2B lead enrichment, compliance teams, and AI agents via Apify MCP Server.

## What It Checks Per Store URL
- **Google Merchant Center JSON-LD:** parses real JSON-LD blocks for `Product`, `Offer` pricing, `MerchantReturnPolicy`, `OfferShippingDetails`, GTIN/SKU identifiers, and syntax errors.
- **EU EAA & WCAG 2.2 AA Static Signals:** checks `<html lang>`, exact numeric viewport zoom locks (`user-scalable=no` / `maximum-scale <= 1`), missing `<img>` `alt`, unnamed `<button>` elements, Accessibility Statement links, and third-party JS overlay scripts.
- **Mobile Hero LCP Speed Bottlenecks:** flags above-the-fold `loading="lazy"` hero images, missing `fetchpriority="high"` / preloads, and render-blocking `<head>` scripts.

Users are only billed on successful (`ok: true`) audits.

## Companion Tools
- Free Browser-Local Hub: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/
- Shopify GMC & Speed Fix Kit: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/merchantschema/
