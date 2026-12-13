# llms.txt & AI Search (GEO) Readiness Auditor

Ultra-fast, **zero-browser**, SSRF-hardened **Generative Engine Optimization (GEO)** and AI Search readiness auditor built for SEO agencies, Shopify/SaaS growth teams, and autonomous AI agents. Audit hundreds of domains in seconds without launching headless Chrome.

## Why Use This Actor?
AI shopping and answer engines (ChatGPT Shopping, Perplexity, Claude, and Google AI Overviews) rely heavily on clean Markdown manifests (`/llms.txt` and `/llms-full.txt`), explicit RFC 9309 `robots.txt` allowlists, and valid Schema.org JSON-LD. Traditional SEO crawlers overlook AI bot directives and fail to detect HTML soft-404 pages masquerading as `/llms.txt`. This lightweight Node.js actor checks every signal deterministically in **256 MB RAM**.

## What It Audits Per Domain
- **`/llms.txt` & `/llms-full.txt` validation:** Distinguishes genuine Markdown manifests from HTML soft-404 fallbacks and inspects heading and Markdown link structure.
- **10 AI Crawler `robots.txt` policies (RFC 9309):** Parses exact allow/block directives for `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `anthropic-ai`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended`, `CCBot`, and `Bytespider`.
- **Structured Data & Semantic HTML:** Extracts all JSON-LD `@type` entities (`Organization`, `Product`, `FAQPage`, `Article`, `OfferShippingDetails`), checks `<main>`/`<article>` landmarks, single `<h1>`, and canonical URL alignment.
- **0–100 GEO Score & Grade (A–F):** Generates prioritized remediation gaps plus a starter `llms.txt` outline whenever one is missing.

## Common Workflows & Integrations
- **Agency Prospecting & Bulk Audits:** Feed a list of 50–1,000 prospect domains from n8n, Make, or Python to flag missing `/llms.txt` and blocked `OAI-SearchBot` policies automatically.
- **Continuous CI / Weekly Monitoring:** Pair with Slack or Airtable to verify that theme deployments never accidentally block AI shopping crawlers in `robots.txt`.
- **AI Agent Tooling (Claude / Cursor / LangChain / CrewAI):** Connect directly via the official Apify MCP Server URL below.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$1.50 / 1,000 domains** (`$0.0015` per completed audit — no monthly subscription required).
- **Zero-Waste Billing:** Charged strictly on completed audits (`ok: true`, HTTP 2xx/3xx). Failed, blocked, or unreachable URLs are never billed.
- **Compute Footprint:** Runs in **256 MB RAM** with zero Chromium overhead.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/llms-txt-ai-readiness-auditor
```

## Sample Output (JSON)
```json
{
  "ok": true,
  "url": "https://lumagoods.store/",
  "geoScore": 83,
  "grade": "B",
  "hasLlmsTxt": true,
  "hasLlmsFullTxt": false,
  "robotsFound": true,
  "aiBotPolicies": {
    "GPTBot": "allowed",
    "OAI-SearchBot": "allowed",
    "PerplexityBot": "allowed",
    "ClaudeBot": "allowed"
  },
  "schemaTypes": ["Organization", "WebSite", "Product"]
}
```

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/llms-txt-ai-readiness-auditor`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
