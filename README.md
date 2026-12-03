# LumaStudio Apify Store Actors (`lumastudio-apify-actors`)

Three ultra-fast, **SSRF-safe, zero-browser** Pay-Per-Event Apify Actors built in Node.js 20 + Cheerio (minimal compute footprint, AI-agent / Apify MCP ready).

## Actors Included

| Actor Directory | Event Charged (on `ok: true` only) | What It Audits |
|---|---|---|
| [`shopify-gmc-eaa-auditor/`](./shopify-gmc-eaa-auditor) | `store-audited` | Shopify detection, Google Merchant Center JSON-LD (`Product`, `MerchantReturnPolicy`, `OfferShippingDetails`), EU EAA / WCAG 2.2 static signals, Mobile Hero LCP speed bottlenecks. |
| [`og-robots-seo-bulk-auditor/`](./og-robots-seo-bulk-auditor) | `page-audited` | `<title>` & meta description lengths, resolved canonical match/duplicates, Open Graph & Twitter Card tags, JSON-LD `@type`, RFC-9309 `/robots.txt` (`Allow:/` override) & `HEAD /sitemap.xml`. |
| [`gdpr-cookie-tracker-auditor/`](./gdpr-cookie-tracker-auditor) | `site-audited` | Pre-consent HTTP `Set-Cookie` capture across redirects, script/DOM verified CMP detection, Consent Mode v2 `"denied"` check, and third-party ad/analytics tracker risk classification. |

## Security & Reliability
- Shared `src/safe_net.js` blocks private/loopback/ULA/link-local/CGNAT IPv4 & IPv6 targets (including DNS resolution + manual redirect validation up to 5 hops), enforces strict `AbortController` timeouts, and bounds response reads to `2 MB`.
- Concurrent worker pools (`maxConcurrency: 1–10`) with per-URL fault isolation.

## Companion Free Browser-Local Tools
- Hub: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/
- Local MCP Server: https://github.com/matiascorrea2024-star/lumastudio-mcp-suite

MIT License © 2026 Matias Correa (LumaStudio)
