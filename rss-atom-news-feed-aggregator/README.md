# RSS, Atom & JSON News Feed Aggregator & Filter

Ultra-fast, **zero-browser**, SSRF-safe feed aggregator built for **AI newsletters, n8n/Make content workflows, brand monitoring, and RAG pipelines**.

## Features
- **Universal Feed Support:** RSS 2.0, RDF, Atom (`<feed>`/`<entry>`), and JSON Feed (`application/feed+json`).
- **Clean Normalized Output:** `feedTitle`, `title`, absolute `link`, ISO-8601 `publishedAt`, `author`, HTML-stripped `summary`, and `categories[]`.
- **Built-In Filtering & Deduplication:** `includeKeywords`, `excludeKeywords`, `sinceHours` freshness window, and cross-feed URL deduplication.

## Pay-Per-Event Pricing
Billed once per successfully aggregated feed URL (`feed-aggregated`). Failed/unreachable/HTML feeds are never billed.
