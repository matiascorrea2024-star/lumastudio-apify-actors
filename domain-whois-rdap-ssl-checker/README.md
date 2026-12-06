# Domain WHOIS / RDAP & Live TLS/SSL Certificate Checker (Zero-Browser)

Fast, **zero-browser domain intelligence and SSL certificate monitor** combining official **RDAP (Registration Data Access Protocol)** registry lookups with direct **TLS port 443 certificate handshakes**. Built for domain due diligence, SecOps certificate expiry monitoring, brand protection, and OSINT enrichment workflows.

## Why Use This Actor?
Legacy WHOIS port-43 scraping is notoriously brittle and inconsistent across TLDs, while separate SSL monitoring tools charge per-domain monthly subscriptions. This lightweight Node.js actor queries standardized `rdap.org` JSON records and opens a direct Node TLS socket to inspect the live leaf certificate — returning registrar details, registration/expiration dates, domain age, nameservers, TLS issuer, SANs, and exact `daysUntilSslExpiry` in **256 MB RAM**.

## What It Extracts Per Domain
- **RDAP Domain Ownership & Lifecycle:** Registrar name, `registeredAt` / creation timestamp, `expiresAt`, `updatedAt`, domain status codes (`clientTransferProhibited`, etc.), and authoritative nameservers.
- **Live TLS / SSL Certificate Inspection (Port 443):** Certificate issuer (`Let's Encrypt`, `Google Trust Services`, `DigiCert`, etc.), subject CN, Subject Alternative Names (`sanCount`), `validFrom`, `validTo`, and exact `daysUntilSslExpiry` plus `sslValid` boolean.
- **Expiry Risk Flags:** Immediately highlights domains or certificates expiring within 30 days so automation pipelines can escalate renewals before outages occur.

## Common Workflows & Integrations
- **Automated SSL & Domain Renewal Alerts (n8n / Slack / PagerDuty):** Audit all client or portfolio domains daily and fire alerts whenever `daysUntilSslExpiry < 14`.
- **Fraud, Trust & M&A Due Diligence:** Check newly registered domain age (`registeredAt`) and registrar signals before onboarding vendors or partners.
- **AI Agent OSINT Tooling (MCP / CrewAI):** Connect directly via Apify MCP for instant domain trust verification.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$5.00 / 1,000 domains** (`$0.005` per checked domain — Pay-Per-Event, no recurring subscription).
- **Compute Footprint:** Pure RDAP HTTP + native TLS socket in **256 MB RAM**.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/domain-whois-rdap-ssl-checker
```

## Sample Output (JSON)
```json
{
  "ok": true,
  "domain": "shopify.com",
  "registrar": "MarkMonitor Inc.",
  "registeredAt": "2005-03-11T01:18:03Z",
  "expiresAt": "2028-03-11T01:18:03Z",
  "ssl": {
    "valid": true,
    "issuer": "Google Trust Services",
    "validTo": "2027-02-14T23:59:59.000Z",
    "daysUntilExpiry": 70
  }
}
```
