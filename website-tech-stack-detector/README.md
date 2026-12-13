# Website Tech Stack Detector (Zero-Browser Wappalyzer Alternative)

High-speed, **zero-browser** website technology fingerprinter that identifies **75+ ecommerce platforms, CMSs, JavaScript frameworks, analytics pixels, marketing automation tools, payment gateways, and CDN/hosting providers** using pure HTTP response headers and HTML signatures.

## Why Use This Actor?
Headless browser tech detectors consume gigabytes of RAM and take 5–10 seconds per domain. This SSRF-protected Node.js actor inspects live HTTP headers (`server`, `cf-ray`, `x-shopify-stage`, `x-vercel-id`, `link`) and HTML script/asset signatures directly in **256 MB RAM**, delivering structured JSON ready for B2B lead enrichment, outbound segmentation, and competitive intelligence.

## Technology Categories Detected
- **Ecommerce & Storefront Platforms:** Shopify, Shopify Plus, WooCommerce, BigCommerce, Magento, Squarespace, Wix, Webflow Ecommerce.
- **CMS & Frontend Frameworks:** WordPress, Webflow, Next.js, Nuxt, Astro, Gatsby, React, Vue, Tailwind CSS, Bootstrap.
- **Analytics & Ad Pixels:** Google Analytics 4 (GA4), Google Tag Manager, Meta Pixel, TikTok Pixel, Hotjar, Microsoft Clarity, Segment, PostHog.
- **Marketing, CRM & Payments:** Klaviyo, HubSpot, Mailchimp, Intercom, Zendesk, Stripe, PayPal, Shop Pay, Klarna, Afterpay.
- **Infrastructure & CDN:** Cloudflare, Vercel, Netlify, Fastly, AWS CloudFront, GitHub Pages, Shopify Edge.

## Common Workflows & Integrations
- **B2B Lead Qualification (n8n / Clay / Make):** Filter raw company domain lists down to exact ICP matches (for example: Shopify + Klaviyo + Meta Pixel, or SaaS sites running Next.js + Stripe + PostHog).
- **Agency Competitive Research:** Benchmark technology adoption across hundreds of prospects in a single run without paying seat-based SaaS subscriptions.
- **Autonomous AI Agents (MCP / CrewAI / LangChain):** Invoke directly as a lightweight enrichment tool via Apify MCP.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$3.00 / 1,000 domains** (`$0.003` per successfully fingerprinted website — zero monthly subscription).
- **Fair Billing:** Billed strictly on successful HTTP 2xx/3xx detections; timeouts and unreachable hosts are excluded.
- **Compute Footprint:** Runs in **256 MB RAM** with configurable concurrency (`maxConcurrency`) and per-request timeout (`timeoutMs`).

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/website-tech-stack-detector
```

## Sample Output (JSON)
```json
{
  "ok": true,
  "url": "https://lumagoods.store/",
  "httpStatus": 200,
  "techCount": 5,
  "technologies": ["Shopify", "Cloudflare", "Google Analytics 4", "PayPal", "Shop Pay"],
  "byCategory": {
    "ecommerce": ["Shopify"],
    "cdn_hosting": ["Cloudflare"],
    "analytics": ["Google Analytics 4"],
    "payments": ["PayPal", "Shop Pay"]
  },
  "server": "cloudflare"
}
```

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/website-tech-stack-detector`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
