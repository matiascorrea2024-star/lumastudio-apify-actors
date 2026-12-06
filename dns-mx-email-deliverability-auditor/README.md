# DNS, MX, SPF & DMARC Email Deliverability Auditor

Pure-DNS, **zero-browser** email authentication and deliverability auditor built for outbound agencies, RevOps engineers, MSPs, and AI lead-enrichment agents. Inspects live `MX`, `SPF` (RFC 7208 10-DNS-lookup limit check), `DMARC` (RFC 7489 organizational domain fallback & policy strength), and `CAA` records across hundreds of domains in seconds.

## Why Use This Actor?
Cold-email teams, B2B agencies, and security auditors frequently need to verify whether target or client domains have valid mail exchangers (`MX`), properly configured SPF records without exceeding the 10-lookup permanent-error threshold (`permerror`), and enforced DMARC policies (`p=quarantine` or `p=reject` vs `p=none`). Using native `node:dns/promises`, this actor audits domains directly over DNS with zero browser or HTTP scraping overhead.

## What It Checks Per Domain
- **Mail Exchangers (`MX`) & Provider Detection:** Lists sorted MX hosts with priority values and identifies major providers (Google Workspace, Microsoft 365, Proofpoint, Mimecast, Zoho, Fastmail).
- **SPF Validation (RFC 7208):** Extracts `v=spf1` TXT records, counts DNS-querying mechanisms (`include:`, `a`, `mx`, `ptr`, `exists:`, `redirect=`), and flags `exceedsLookupLimit: true` when lookups exceed 10.
- **DMARC Validation (RFC 7489):** Queries `_dmarc.<domain>` with automatic organizational apex fallback, parses `p=` and `sp=` policies, and computes the effective enforcement posture.
- **Certificate Authority Authorization (`CAA`):** Detects whether CAA records restrict SSL certificate issuance.

## Common Workflows & Integrations
- **Cold-Email & Agency Lead Qualification (n8n / Clay / Make):** Pre-screen prospect lists to eliminate dead domains (no MX) or identify high-value clients missing DMARC enforcement for deliverability consulting.
- **Domain Portfolio Health Monitoring:** Audit dozens of sending domains daily and alert Slack immediately if an SPF edit breaks the 10-lookup limit.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$3.00 / 1,000 domains** (`$0.003` per audited domain — Pay-Per-Event, zero subscription).
- **Compute Footprint:** Ultra-light **256 MB RAM** pure DNS engine.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/dns-mx-email-deliverability-auditor
```

## Sample Output (JSON)
```json
{
  "ok": true,
  "domain": "shopify.com",
  "mxRecords": [{"exchange": "aspmx.l.google.com", "priority": 1}],
  "spf": {"present": true, "directLookupCount": 5, "exceedsLookupLimit": false},
  "dmarc": {"present": true, "policy": "reject", "effectivePolicy": "reject"},
  "hasCaa": true
}
```
