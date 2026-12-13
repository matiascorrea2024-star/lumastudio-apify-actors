# Google News Scraper – Search, Topics & Monitoring

Scrape **Google News** articles by keyword, topic or section, in any country and language. Get the headline, publisher, domain, ISO publish date, snippet, Google News link and the other outlets covering the same story, as clean JSON, CSV or Excel.

- **$1.50 per 1,000 articles.** A tiny $0.00005 start fee per run and no monthly rent. Empty searches cost almost nothing.
- **Up to 5,000 articles per query.** Google News feeds stop at about 100 results. This scraper splits the date range day by day to go well past that limit.
- **Monitoring mode.** Turn on `onlyNew` and schedule the actor. Each run returns, and bills, only articles you have not seen before.
- **Fast and light.** Plain HTTP, no browser, 256 MB of memory. Usually no proxy is needed.
- **Any edition.** US, UK, Germany, France, Spain, Argentina, Mexico, Brazil, India, Japan and more, with automatic fallback when an edition returns nothing.

## What you can do with it

- **Media monitoring and PR:** track mentions of your brand, competitors or executives every hour.
- **Market and trading signals:** feed headlines about tickers, sectors or commodities into sentiment models.
- **AI agents and RAG:** give an LLM fresh news context through the Apify API or the Apify MCP server.
- **Research and journalism:** build datasets of coverage for a topic over weeks or months.
- **SEO and content:** see which publishers rank in Google News for your keywords.

## Input

Every field is optional. Without any input the actor searches "artificial intelligence" for the last 7 days.

| Field | Type | Description |
|---|---|---|
| `queries` | array | Keywords to search. Google operators work: `"exact phrase"`, `OR`, `-exclude`, `site:reuters.com`, `intitle:`. |
| `topics` | array | Sections: `TOP`, `WORLD`, `NATION`, `BUSINESS`, `TECHNOLOGY`, `ENTERTAINMENT`, `SPORTS`, `SCIENCE`, `HEALTH`, or a Google News topic URL or ID. |
| `maxItems` | integer | Maximum articles per query or topic, from 1 to 5,000. Default 25. |
| `timeframe` | string | `1h`, `1d`, `7d`, `30d`, `1y` or `all`. Default `7d`. |
| `dateFrom` / `dateTo` | string | Absolute range, `YYYY-MM-DD`. Overrides `timeframe`. |
| `region_language` | string | Edition as `COUNTRY:language`, for example `GB:en`, `DE:de`, `AR:es`, `BR:pt`. Default `US:en`. |
| `onlyNew` | boolean | Return only articles not returned by previous runs. |
| `splitByDay` | boolean | Deep search past the 100-article feed limit. Default on. |
| `includeRelatedArticles` | boolean | Add other outlets covering the same story. Default on. |
| `maxConcurrency` | integer | Queries processed in parallel, from 1 to 5. Default 2. |

### Example input

```json
{
  "queries": ["nvidia earnings", "\"electric vehicles\" -tesla"],
  "topics": ["BUSINESS"],
  "maxItems": 300,
  "timeframe": "30d",
  "region_language": "US:en",
  "onlyNew": false
}
```

## Output

One record per article:

```json
{
  "ok": true,
  "query": "nvidia earnings",
  "topic": null,
  "position": 1,
  "title": "Nvidia beats revenue estimates as data center sales surge",
  "fullTitle": "Nvidia beats revenue estimates as data center sales surge - Reuters",
  "source": "Reuters",
  "sourceUrl": "https://www.reuters.com",
  "domain": "reuters.com",
  "publisher": "Reuters",
  "publisherUrl": "https://www.reuters.com",
  "publishedAt": "2026-11-19T21:42:00.000Z",
  "pubDate": "Thu, 19 Nov 2026 21:42:00 GMT",
  "googleNewsUrl": "https://news.google.com/rss/articles/CBMi...",
  "link": "https://news.google.com/rss/articles/CBMi...",
  "guid": "CBMi...",
  "snippet": "Nvidia beats revenue estimates as data center sales surge Reuters",
  "description": "Nvidia beats revenue estimates as data center sales surge Reuters",
  "relatedArticles": [
    { "title": "Nvidia results top forecasts", "source": "CNBC", "url": "https://news.google.com/rss/articles/CBMi..." }
  ],
  "country": "US",
  "language": "en",
  "edition": "US:en",
  "timeRange": "30d",
  "fetchedAt": "2026-12-08T12:00:00.000Z"
}
```

The example values are illustrative. Export the dataset as JSON, CSV, Excel, XML or RSS, or read it through the Apify API.

## Pricing

Pay per event: **$0.0015 per article** ($1.50 per 1,000 articles). Starting a run costs only $0.00005, and searches that find no articles cost nothing more. You can cap your spend with the maximum charge setting of a run, and the actor stops cleanly at that limit.

| Articles | Cost |
|---|---|
| 1,000 | $1.50 |
| 10,000 | $15.00 |
| 100,000 | $150.00 |

## Coming from another Google News scraper?

You can usually keep your existing input as it is. These common field names are accepted:

| Your field | Works as |
|---|---|
| `query`, `keywords`, `searchTerms` | `queries` |
| `topic` | `topics` |
| `maxArticles`, `maxArticlesPerQuery`, `maxResults` | `maxItems` |
| `language: "US:en"`, `regionLanguage`, `edition` | `region_language` |
| `country` + `language` (for example `"DE"` + `"de"`) | `region_language` |
| `timeframe` values `1h`, `24h`, `1d`, `7d`, `1w`, `1m`, `30d`, `1y` | `timeframe` |
| `openEndedDateRange`, `timeRange`, `period` | `timeframe` |
| `dateFrom` / `dateTo`, `startDate` / `endDate` | date range |
| `onlyNewArticles` | `onlyNew` |
| `proxyConfiguration` | accepted, usually not needed |

The output keeps the usual field names: `title`, `source`, `publisher`, `link`, `publishedAt`, `pubDate` and `description`. It adds `domain`, `publisherUrl`, `relatedArticles`, `position`, `edition` and `fetchedAt`.

## FAQ

**Why do other scrapers return only about 100 articles?**
A Google News feed holds about 100 items per query. With `splitByDay` on, this actor runs the same query for each day, or each week for long ranges, and removes duplicates. A busy keyword over a month can return thousands of articles.

**Do I get the original publisher URL?**
You get the publisher homepage (`sourceUrl`, `domain`) and the Google News article link, which redirects to the original article when opened in a browser.

**How do I monitor news on a schedule?**
Set `onlyNew` to true and create an Apify Schedule, for example every hour. Each run returns only fresh articles. Connect a webhook, Make, Zapier or n8n to send them to Slack, email, a sheet or a database.

**Can I search in other languages?**
Yes. Set `region_language`, for example `FR:fr`, `JP:ja` or `MX:es`. If an edition returns nothing, the actor retries with a close fallback.

**Can I use Google search operators?**
Yes: `"exact phrase"`, `OR`, `-word`, `site:`, `intitle:`, and `when:`, `after:` or `before:` written in the query itself.

**Is it legal?**
The actor reads public Google News RSS feeds and collects no personal data. You are responsible for how you use the results.

## Support

Open an issue in the Issues tab. Bugs are usually fixed within 24 hours.

*Independent tool, not affiliated with Google. Google News is a trademark of Google LLC.*

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/google-news-rss-search-scraper`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
