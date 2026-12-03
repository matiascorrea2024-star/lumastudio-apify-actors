# Website Contact Email, Phone, Social & Tech Stack Extractor

Fast, SSRF-safe **zero-browser** B2B lead enrichment Actor for sales teams, agencies, n8n/Make workflows, and AI agents (Apify MCP ready).

## What It Extracts Per Website
- Public business email addresses from `mailto:` links and visible page text (filters `noreply`, Sentry, image filenames, and placeholder domains)
- Normalized deduplicated `tel:` phone numbers
- Social profiles: LinkedIn, X/Twitter, Instagram, Facebook, YouTube, TikTok, GitHub
- Prioritized same-origin `/contact` / `/impressum` follow-up (falling back to `/about`) when no email appears on the homepage
- Structural CMS & Commerce stack detection (Shopify, WordPress, WooCommerce, Webflow, Next.js, Framer, Wix, Squarespace, HubSpot, Klaviyo, Stripe)

Users are only billed on successful (`ok: true`) extractions (`$10 / 1,000` websites).
