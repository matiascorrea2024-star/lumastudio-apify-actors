# HTTP Security Headers, CSP, HSTS & Email Auth (SPF/DMARC) Auditor

Zero-browser **web security posture and email authentication scanner** built for DevSecOps teams, MSPs, penetration-test pre-checks, compliance agencies, and AI agents. Grades every domain from **0–100 (A–F)** across transport security, XSS/clickjacking headers, privacy directives, and live DNS SPF/DMARC protection.

## Why Use This Actor?
Security questionnaires, SOC 2 readiness reviews, and MSP client onboarding require quick, repeatable verification of HTTP response headers and email spoofing controls across dozens or hundreds of customer domains. Running manual curl checks or bloated headless scanners slows teams down. This SSRF-protected Node.js actor audits HTTP headers and DNS TXT records concurrently in **256 MB RAM** with zero browser overhead.

## What It Grades (0–100 / Grade A–F)
- **HTTPS & Transport Hardening:** Verifies HTTPS redirect enforcement and `Strict-Transport-Security` (HSTS `max-age`, `includeSubDomains`, `preload`).
- **XSS & Clickjacking Protection:** Evaluates `Content-Security-Policy` (CSP), `X-Frame-Options` / `frame-ancestors`, and `X-Content-Type-Options: nosniff`.
- **Browser Isolation & Surface Reduction:** Checks `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and flags exposed `X-Powered-By` server fingerprints.
- **Email Spoofing Auth (Live DNS TXT with RFC 7489 apex fallback):** Validates `SPF` (`v=spf1`) and `_dmarc` (`v=DMARC1`, distinguishing `p=none` from enforced `quarantine`/`reject`).

## Common Workflows & Integrations
- **MSP & Agency Prospecting (n8n / Make / Clay):** Audit prospect domains in bulk and surface actionable A–F security header and DMARC gaps automatically.
- **CI/CD & Post-Deploy Regression Checks:** Verify after every Cloudflare, Vercel, or Shopify deploy that security headers were not stripped.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$4.00 / 1,000 domains** (`$0.004` per successfully audited domain — Pay-Per-Event, zero monthly subscription).
- **Fair Billing:** Charged strictly on completed audits (`ok: true`); unreachable or invalid targets are never billed.
- **Compute Footprint:** Runs in **256 MB RAM** with zero Chromium compute burn.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/security-headers-ssl-auditor
```

## Sample Output (JSON)
```json
{
  "ok": true,
  "url": "https://lumagoods.store/",
  "securityScore": 78,
  "grade": "B",
  "httpsEnforced": true,
  "headers": {
    "strictTransportSecurity": true,
    "contentSecurityPolicy": true,
    "xContentTypeOptions": true,
    "xFrameOptions": true
  },
  "emailAuth": {"hasSpf": true, "dmarcPolicy": "quarantine"}
}
```

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/security-headers-ssl-auditor`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
