# Bulk Domain WHOIS (RDAP) Age & SSL Expiry Checker

Zero-browser domain due-diligence and SSL expiry watchdog combining **official IANA RDAP JSON** and **live TLS/SSL socket inspection**.

## What It Returns
- **RDAP Registration:** `registrar`, `createdAt`, `updatedAt`, `expiresAt`, `domainAgeDays`, `daysUntilDomainExpiry`, `nameservers[]`, `statuses[]`.
- **Live TLS/SSL:** `sslValid`, `sslDaysRemaining`, `sslIssuer`, `sslProtocol`, `sslValidTo`, and SANs.

## Pay-Per-Event Pricing (`$5 / 1,000 domains`)
Billed only when RDAP or TLS succeeds (`ok: true`). Invalid or unreachable domains are never charged.
