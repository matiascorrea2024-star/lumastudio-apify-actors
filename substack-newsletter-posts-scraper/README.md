# Substack Newsletter Posts, Engagement & Archive Scraper

Fast, zero-browser Apify Actor for extracting Substack newsletter archives, post metadata, engagement signals (reactions & comments), word counts, free/paid audience tags, podcast audio URLs, and canonical links.

## Why use this Actor?
- **Ultra-fast JSON Archive API + Automatic RSS Fallback:** Queries Substack's public `/api/v1/archive` endpoint with cursor pagination and falls back automatically to `/feed` RSS when needed. No headless browser required.
- **Supports Handles & Custom Domains:** Pass simple handles (`pragmaticengineer`), full `*.substack.com` URLs, or custom Substack domains (`lennysnewsletter.com`, `astralcodexten.com`).
- **Pay-Per-Event Pricing:** Transparent `$0.002` per scraped post (`$2.00 / 1,000 posts`).

## Input Example

```json
{
  "newsletters": [
    "pragmaticengineer",
    "lennysnewsletter.com",
    "astralcodexten"
  ],
  "keywords": ["AI", "engineering"],
  "freeOnly": false,
  "maxPostsPerNewsletter": 20
}
```

## Output Sample

```json
{
  "ok": true,
  "newsletter": "pragmaticengineer",
  "source": "archive_json",
  "postId": "227706038",
  "title": "The Pulse: new gig offers devs $150-$250p/h to train AI models",
  "subtitle": "Also: is it the end of the IDE as a mainstream dev tool?",
  "authorName": "Gergely Orosz",
  "audience": "only_paid",
  "wordCount": 4091,
  "reactionCount": 29,
  "commentCount": 1,
  "postUrl": "https://newsletter.pragmaticengineer.com/p/the-pulse-new-gig-offers-devs-150",
  "podcastUrl": null,
  "coverImage": "https://substackcdn.com/image/...",
  "publishedAt": "2026-12-03T17:20:57.171Z",
  "fetchedAt": "2026-12-04T16:50:00.000Z"
}
```

## Common Use Cases
- AI research pipelines, RAG ingestion, and newsletter monitoring agents
- Content marketing & topic trend analysis across top B2B and tech Substacks
- Creator & sponsor intelligence using likes, comment counts, cadence, and paid vs. free ratios
