# LumaStudio Apify Store Actors (`lumastudio-apify-actors`)

Twenty-five ultra-fast, **SSRF-safe, zero-browser** Pay-Per-Event Apify Store Actors built in Node.js 20 (256 MB RAM footprint, AI-agent / Apify MCP & n8n ready).

- **Apify Store Profile:** https://apify.com/lunastudio
- **StoreDoctor AI Live Scanner & $0-Upfront Sprint ($79 GMC / $250 Full):** https://storedoctor.storedoctor-ai.workers.dev/sprint

## Actors Included (All Built & Monetized under `lunastudio`)

| # | Actor Directory | Event Charged (`ok: true` only) | What It Does |
|---|---|---|---|
| 1 | [`shopify-gmc-eaa-auditor/`](./shopify-gmc-eaa-auditor) | `store-audited` ($5/1k) | Shopify detection, Google Merchant Center JSON-LD (`Product`, `MerchantReturnPolicy`, `OfferShippingDetails`), EU EAA / WCAG 2.2 static signals & Mobile Hero LCP bottlenecks. |
| 2 | [`og-robots-seo-bulk-auditor/`](./og-robots-seo-bulk-auditor) | `page-audited` ($4/1k) | `<title>` & meta description lengths, resolved canonical match/duplicates, Open Graph & Twitter Card tags, JSON-LD `@type`, RFC-9309 `/robots.txt` (`Allow:/` override) & `HEAD /sitemap.xml`. |
| 3 | [`gdpr-cookie-tracker-auditor/`](./gdpr-cookie-tracker-auditor) | `site-audited` ($5/1k) | Pre-consent HTTP `Set-Cookie` capture across redirects, script/DOM verified CMP detection, Consent Mode v2 `"denied"` verification, and third-party ad/analytics tracker risk classification. |
| 4 | [`website-contact-social-extractor/`](./website-contact-social-extractor) | `site-enriched` ($3/1k) | Extracts public business emails (junk/noreply filtered), `tel:` phones, LinkedIn/X/Instagram/YouTube/GitHub/TikTok links, `/contact` fallback, and CMS/ecommerce tech stack. |
| 5 | [`security-headers-ssl-auditor/`](./security-headers-ssl-auditor) | `domain-audited` ($4/1k) | Grades A–F HTTPS, HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and live DNS `SPF` + `DMARC` email authentication records. |
| 6 | [`sitemap-broken-links-auditor/`](./sitemap-broken-links-auditor) | `url-checked` ($2/1k) | Expands `sitemap.xml` & nested `<sitemapindex>` files and checks every URL for HTTP 200/301/404/500 status, redirects, and TTFB latency. |
| 7 | [`llms-txt-ai-readiness-auditor/`](./llms-txt-ai-readiness-auditor) | `domain-geo-audited` ($4/1k) | Audits `/llms.txt`, `/llms-full.txt`, 10 AI crawler policies in `robots.txt` (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `OAI-SearchBot`), JSON-LD richness, GEO Score (0–100), and starter `llms.txt` drafts. |
| 8 | [`website-tech-stack-detector/`](./website-tech-stack-detector) | `site-fingerprinted` ($3/1k) | Zero-browser bulk Wappalyzer-style tech stack detector covering 75+ ecommerce platforms, CMS, frontend frameworks, analytics pixels, marketing automation, payments, CDNs, reviews, and GDPR CMPs. |
| 9 | [`pricing-page-saas-monitor/`](./pricing-page-saas-monitor) | `pricing-page-checked` ($4/1k) | Extracts SaaS pricing tiers, currencies, amounts, billing periods, trial/freemium/annual-discount flags, and deterministic SHA-256 `pricingFingerprint` for change-alert workflows. |
| 10 | [`dns-mx-email-deliverability-auditor/`](./dns-mx-email-deliverability-auditor) | `domain-deliverability-checked` ($3/1k) | Pure-DNS bulk email deliverability auditor: MX mail provider detection, SPF RFC-7208 lookup limits, DMARC enforcement, common DKIM selectors, BIMI & CAA. |
| 11 | [`ecommerce-product-schema-extractor/`](./ecommerce-product-schema-extractor) | `product-extracted` ($4/1k) | Universal zero-browser product & offer extractor (Shopify, WooCommerce, BigCommerce, Magento): JSON-LD Product/ProductGroup + Open Graph price, currency, SKU, GTIN, stock, rating & images. |
| 12 | [`rss-atom-news-feed-aggregator/`](./rss-atom-news-feed-aggregator) | `feed-aggregated` ($2/1k) | Bulk RSS 2.0, Atom & JSON Feed aggregator with HTML stripping, cross-feed URL deduplication, `includeKeywords`/`excludeKeywords` & `sinceHours` filtering. |
| 13 | [`shopify-store-catalog-json-scraper/`](./shopify-store-catalog-json-scraper) | `product-scraped` ($3/1k) | Paginated Shopify `/products.json` full catalog extractor: prices, compare-at discounts, variants, SKUs, stock, vendors, tags, images & clean text descriptions. |
| 14 | [`job-board-ats-scraper/`](./job-board-ats-scraper) | `job-scraped` ($3/1k) | Official public-JSON ATS job board scraper for Greenhouse, Lever & Ashby with remote & keyword filters. |
| 15 | [`domain-whois-rdap-ssl-checker/`](./domain-whois-rdap-ssl-checker) | `domain-rdap-ssl-checked` ($5/1k) | Official IANA RDAP domain age/registrar/expiry lookup + live port-443 TLS/SSL validity, issuer & expiry countdown. |
| 16 | [`github-repo-lead-scraper/`](./github-repo-lead-scraper) | `repo-enriched` ($4/1k) | GitHub REST API repo intelligence & maintainer lead enricher (stars, forks, license, homepage, company, X/Twitter, public email). |
| 17 | [`youtube-channel-rss-metadata-extractor/`](./youtube-channel-rss-metadata-extractor) | `channel-extracted` ($5/1k) | Zero-browser YouTube `@handle`/channel ID Atom RSS extractor: latest 15 videos, exact view counts, avg recent views, cadence & creator contact emails. |

## Security & Reliability
- Shared `src/safe_net.js` blocks private/loopback/ULA/link-local/CGNAT IPv4 & IPv6 targets (with `dns.lookup` + manual redirect validation <=5 hops), enforces strict `AbortController` timeouts, and bounds response reads to `2 MB`.
- Concurrent worker pools (`maxConcurrency: 1–10`) with per-URL fault isolation.

## Companion Free Tools & Integrations
- Free Browser-Local Tool Hub: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/
- Zero-Dependency Local MCP Server: https://github.com/matiascorrea2024-star/lumastudio-mcp-suite
- n8n Agency Audit Workflows: https://github.com/matiascorrea2024-star/n8n-agency-audit-workflows

MIT License © 2026 Matias Correa (LumaStudio)
