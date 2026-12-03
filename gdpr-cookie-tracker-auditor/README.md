# GDPR Pre-Consent Cookie, CMP & Third-Party Tracker Auditor

Fast, SSRF-safe zero-browser GDPR & ePrivacy pre-consent compliance scanner built for EU agencies, privacy consultants, and AI agents (Apify MCP ready).

## Features
- Captures HTTP `Set-Cookie` headers across the entire redirect chain prior to user consent (`Secure`, `HttpOnly`, `SameSite`, tracking cookie classification)
- Script & DOM-container verified Consent Management Platform detection (OneTrust, Cookiebot, Didomi, Usercentrics, Complianz, Axeptio, Quantcast, Iubenda, Shopify Privacy — zero copy false positives)
- Detects initial-HTML third-party trackers (GA4/GTM, Meta Pixel, TikTok Pixel, Hotjar, Clarity, LinkedIn, Klaviyo, HubSpot, Pinterest) and verifies explicit Google Consent Mode v2 `"denied"` defaults
- Outputs clear `LOW / MEDIUM / HIGH` pre-consent risk summary; billed only on successful (`ok: true`) audits

Companion browser-local checklist & tools: https://matiascorrea2024-star.github.io/lumastudio-seo-tools/gdpr-cookie-consent-audit-checklist.html
