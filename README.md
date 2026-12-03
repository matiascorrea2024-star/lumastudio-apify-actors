# LumaStudio Apify Store Actors (`lumastudio-apify-actors`)

Six ultra-fast, **SSRF-safe, zero-browser** Pay-Per-Event Apify Store Actors built in Node.js 20 + Cheerio (256 MB RAM footprint, AI-agent / Apify MCP & n8n ready).

## Actors Included (All Live on Apify Store under `lunastudio`)

| # | Actor Directory | Event Charged (`ok: true` only) | What It Does |
|---|---|---|---|
| 1 | [`shopify-gmc-eaa-auditor/`](./shopify-gmc-eaa-auditor) | `store-audited` ($20/1k) | Shopify detection, Google Merchant Center JSON-LD (`Product`, `MerchantReturnPolicy`, `OfferShippingDetails`), EU EAA / WCAG 2.2 static signals & Mobile Hero LCP bottlenecks. |
| 2 | [`og-robots-seo-bulk-auditor/`](./og-robots-seo-bulk-auditor) | `page-audited` ($15/1k) | `<title>` & meta description lengths, resolved canonical match/duplicates, Open Graph & Twitter Card tags, JSON-LD `@type`, RFC-9309 `/robots.txt` (`Allow:/` override) & `HEAD /sitemap.xml`. |
| 3 | [`gdpr-cookie-tracker-auditor/`](./gdpr-cookie-tracker-auditor) | `site-audited` ($20/1k) | Pre-consent HTTP `Set-Cookie` capture across redirects, script/DOM verified CMP detection, Consent Mode v2 `"denied"` verification, and third-party ad/analytics tracker risk classification. |
| 4 | [`website-contact-social-extractor/`](./website-contact-social-extractor) | `site-enriched` ($10/1k) | Extracts public business emails (junk/noreply filtered), `tel:` phones, LinkedIn/X/Instagram/YouTube/GitHub/TikTok links, `/contact` fallback, and CMS/ecommerce tech stack. |
| 5 | [`security-headers-ssl-auditor/`](./security-headers-ssl-auditor) | `domain-audited` ($15/1k) | Grades A–F HTTPS, HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and live DNS `SPF` + `DMARC` email authentication records. |
| 6 | [`sitemap-broken-links-auditor/`](./sitemap-broken-links-auditor) | `url-checked` ($10/1k) | Expands `sitemap.xml` & nested `<sitemapindex>` files and checks every URL for HTTP 200/301/404/500 status, redirects, and TTFB latency. |

## Security & Reliability
- Shared `src/safe_net.js` blocks private/loopback/ULA/link-local/CGNAT IPv4 & IPv6 targets (with `dns.lookup` + manual redirect validation <=5 hops), enforces strict `AbortController` timeouts, and bounds response reads to `2 MB`.
- Concurrent worker pools (`maxConcurrency: 1–10`) with per-URL fault isolation.

## Companion Free Tools & Integrations
- Free Browser-Local Tool Hub: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/
- Zero-Dependency Local MCP Server: https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- n8n Agency Audit Workflows: https://github.com/matiascorrea2024-star/n8n-agency-audit-workflows

MIT License © 2026 Matias Correa (LumaStudio)
