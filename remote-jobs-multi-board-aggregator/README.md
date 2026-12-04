# Remote Jobs Multi-Board Scraper (RemoteOK, Remotive, Himalayas & Arbeitnow)

Ultra-fast, deduplicated remote jobs aggregator powered by 4 official public JSON APIs (`remoteok.com`, `remotive.com`, `himalayas.app`, `arbeitnow.com`).

## Why Use This Actor?
- **4 Remote Job Boards in 1 Call ($2 / 1,000 jobs):** Pay-Per-Event billing (`job-extracted` @ `$0.002`) with automatic cross-board deduplication.
- **Zero Proxies, Zero Headless Browser:** Completes in under 3 seconds in `256 MB` RAM.
- **Clean Normalized Output:** Standardized `source`, `title`, `company`, `companyLogo`, `location`, `tags`, `salaryMin`, `salaryMax`, `currency`, `publishedAt`, and direct `applyUrl` — ideal for AI job boards, recruiting agencies, n8n pipelines, and sales hiring-signal alerts.
