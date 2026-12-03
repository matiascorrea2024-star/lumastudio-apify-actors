# DNS MX, SPF, DMARC, DKIM & BIMI Email Auditor

Ultra-fast, **pure-DNS zero-browser** email deliverability and authentication auditor built for cold-email agencies, SDRs, MSPs, and security teams.

## What It Checks Per Domain
- **MX & Mail Provider Identification:** Google Workspace, Microsoft 365, Proofpoint, Mimecast, Zoho Mail, Proton Mail, Fastmail, Cloudflare Email Routing, Amazon SES, Mailgun, GoDaddy, Namecheap.
- **SPF (RFC 7208):** detects missing/duplicate `v=spf1` records, direct DNS lookup count (`> 10` limit warning), and policy strength (`-all`, `~all`, `?all`, `+all`).
- **DMARC (RFC 7489):** parses `p=`, `sp=`, `pct=`, `rua=` with organizational apex fallback for subdomains.
- **DKIM, BIMI & CAA:** probes up to 12 common DKIM selectors in parallel, checks `default._bimi`, and checks `CAA` certificate authority records.
- **Deliverability Score (0–100, Grade A–F) + Actionable Gaps.**

## Pay-Per-Event Pricing
Billed only on resolving domains (`ok: true`). Non-existent (`NXDOMAIN`) or malformed inputs are never billed.
