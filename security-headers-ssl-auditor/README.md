# HTTP Security Headers, CSP, HSTS & Email Auth (SPF/DMARC) Auditor

Zero-browser security posture scanner for DevSecOps teams, MSPs, compliance audits, and AI agents (Apify MCP ready).

## What It Grades (A–F / 0–100)
- **HTTPS & Transport:** HTTPS enforcement, `Strict-Transport-Security` (HSTS)
- **XSS & Clickjacking Defense:** `Content-Security-Policy` (CSP), `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options: nosniff`
- **Privacy & Surface Reduction:** `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, exposed `X-Powered-By` header check
- **Email Spoofing Auth (Live DNS TXT with RFC-7489 parent fallback):** verifies `SPF` (`v=spf1`) and `_dmarc` (`v=DMARC1`, policy `none` vs `quarantine`/`reject`)

Billed strictly on successful (`ok: true`) audits (`$15 / 1,000` domains).
