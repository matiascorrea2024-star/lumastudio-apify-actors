# Google Ads Transparency Center Scraper & API

Scrape the **Google Ads Transparency Center** (adstransparency.google.com) without a login or a headless browser. Look up any brand, website domain or advertiser ID and get every Google ad it runs on Search, YouTube, Display, Shopping, Maps and Play. Each ad comes with its creative ID, format, first and last shown dates, days active, image or preview URL, YouTube video ID, text-ad copy and per-country reach.

Use it for **competitor ad research**, **ad spy and creative swipe files**, **brand-safety and compliance monitoring**, **agency pitches** and **AI agents** that need live ad data.

> Independent tool. Not affiliated with, endorsed by or sponsored by Google. It only reads public data from the Ads Transparency Center.

---

## Why this actor

- **About 25% cheaper per result.** You pay per ad you get, with no start fee and no charge for empty searches. See the [pricing table](#pricing-pay-per-event).
- **Drop-in input.** Use the field names you already know (`queries`, `domains`, `advertiserIds`, `startUrls`, `region`, `platforms`, `adFormat`, `startDate`, `endDate`, `maxAdsPerSearch`). See [How to migrate](#how-to-migrate-from-another-ads-transparency-scraper).
- **More fields at no extra cost:**
  - `shownForDays`: how many days each ad has been running.
  - `youtubeVideoId` and `youtubeUrl` for video ads.
  - `advertiserCountry` (the advertiser's registered country).
  - A ready-made `adUrl` link to each creative.
- **Text-ad copy (optional).** Extracts the headline, description, display URL and business name from text ads.
- **Monitoring mode.** `onlyNewAds` returns only the ads you have not seen in previous runs. Schedule it daily and get only what is new.
- **Advertiser discovery.** `resultType: "advertisers"` turns a brand name or domain into the advertiser IDs behind it, with approximate ad counts.
- **Light and fast.** Runs in 256 MB with plain HTTP and no browser. It respects rate limits and backs off automatically.

## What you can scrape

| Input | Example | What you get |
|---|---|---|
| Brand name | `nike` | Ads from the top matching advertisers (`maxAdvertisersPerQuery`) |
| Domain | `nike.com` | All ads that point to that website, from any advertiser |
| Advertiser ID | `AR16735076323512287233` | Every ad from that advertiser |
| Transparency Center URL | `https://adstransparency.google.com/advertiser/AR...?region=US` | The same as the ID, and the URL's region is respected |
| Bulk list | One query per line in `urlsFromFile` | Batch research in one run |

Filters:
- `region`: any country code, or `anywhere`.
- `platforms`: SEARCH, YOUTUBE, MAPS, PLAY or SHOPPING.
- `adFormat`: ALL, TEXT, IMAGE or VIDEO.
- `startDate` and `endDate`: the Transparency Center keeps roughly the last 400 days.

## Input example

```json
{
  "queries": ["nike.com", "adidas"],
  "advertiserIds": ["AR16735076323512287233"],
  "region": "US",
  "adFormat": "ALL",
  "maxAdsPerSearch": 200,
  "includeAdText": true,
  "includeDetails": false,
  "onlyNewAds": false
}
```

## Output example (ads)

```json
{
  "creativeId": "CR10449491775734153217",
  "advertiserId": "AR16735076323512287233",
  "advertiserName": "Nike, Inc.",
  "advertiserCountry": "US",
  "domain": "nike.com",
  "format": "VIDEO",
  "firstShown": "2026-09-14",
  "lastShown": "2026-12-06",
  "shownForDays": 84,
  "imageUrl": "https://i.ytimg.com/vi/xxxxxxxxxxx/hqdefault.jpg",
  "previewUrl": null,
  "youtubeVideoId": "xxxxxxxxxxx",
  "youtubeUrl": "https://www.youtube.com/watch?v=xxxxxxxxxxx",
  "adUrl": "https://adstransparency.google.com/advertiser/AR16735076323512287233/creative/CR10449491775734153217?region=US",
  "region": "US",
  "matchedQuery": "nike.com",
  "matchedVia": "website"
}
```

The values above show the shape of a record; they are not real data.

With `includeAdText: true`, text ads also carry `adTextKind`, `adHeadline`, `adHeadlineDynamic`, `adDescription`, `adDisplayUrl`, `adBusinessName` and `adTextLines`.

With `includeDetails: true`, each ad also carries:
- `variationCount` and `variations`, with every image, video or text variation and its size;
- `regionsShown`, with each country and the first and last date the ad was shown there;
- `audienceSelection`, showing which targeting criteria are included or excluded;
- `legalName`, the advertiser's legal name;
- `impressionsMin` and `impressionsMax`, the impression range Google publishes for the ad;
- `platformImpressions` and `platforms`, the impression range for each Google platform (Search, YouTube, Maps, Play, Shopping);
- `firstShownOnOrBefore`, the earliest date Google reports for the ad.

Google publishes impression ranges, platforms and first-shown dates only for ads shown in the EU/EEA, under the Digital Services Act. Pick an EU region (for example `DE` or `FR`) to get them. For other regions these fields are `null`, and inside `regionsShown` they are filled only for the EU/EEA countries.

### Output example (advertisers mode)

```json
{
  "advertiserId": "AR16735076323512287233",
  "name": "Nike, Inc.",
  "countryCode": "US",
  "approxAdCountLow": 1000,
  "approxAdCountHigh": 2000,
  "matchedQuery": "nike",
  "matchedVia": "advertiser name",
  "region": "US",
  "advertiserUrl": "https://adstransparency.google.com/advertiser/AR16735076323512287233?region=US"
}
```

Download the results as JSON, CSV, Excel or HTML, or read them through the Apify API.

## Pricing (pay per event)

| Event | When it is charged | Price | Per 1,000 |
|---|---|---|---|
| `ad` | Each ad saved to the dataset | $0.0015 | $1.50 |
| `detail` | Each ad enriched with `includeDetails` | $0.0022 | $2.20 |
| `adText` | Each text ad whose copy is extracted with `includeAdText` | $0.0015 | $1.50 |
| `advertiser` | Each advertiser saved in `resultType: "advertisers"` | $0.0022 | $2.20 |

You are not charged to start a run, for searches that return nothing, for duplicates or for failed lookups. YouTube video IDs are resolved for free. Set a **maximum cost per run** in Apify: the actor stops cleanly before going over it and tells you why in the run status.

Example: 1,000 ads with text copy and no details cost **$1.50 to $3.00**, depending on how many of them are text ads.

## How to migrate from another Ads Transparency scraper

1. Paste your current input JSON. `queries`, `domains`, `advertiserIds`, `startUrls`, `region`, `platforms`, `adFormat`, `startDate`, `endDate` and `maxAdsPerSearch` work as they are.
2. Your existing columns (`creativeId`, `advertiserId`, `advertiserName`, `format`, `firstShown`, `lastShown`, `imageUrl`, `previewUrl`, `region`) keep the same names. New columns are only added, never renamed, so existing CSV or Sheets mappings keep working.
3. Run a small test with `maxAdsPerSearch: 20` and compare the output.
4. Switch your schedule or API call to this actor's ID. Everything else stays the same.

## Use with AI agents (MCP)

This actor works as a tool for Claude, ChatGPT, Cursor and other MCP clients through the Apify MCP server at `https://mcp.apify.com`. Add the actor to your MCP configuration. An agent can then answer "what ads is example.com running on YouTube in Germany?" with live data.

## API example

```bash
curl -X POST "https://api.apify.com/v2/acts/lunastudio~google-ads-transparency-scraper/run-sync-get-dataset-items?token=YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"queries":["nike.com"],"region":"US","maxAdsPerSearch":50}'
```

## FAQ

**Do I need a Google account or cookies?**
No. The actor reads the same public data that anyone can see on the Ads Transparency Center without logging in.

**Does it show ad spend or impressions?**
Spend is not public. Impressions are: Google publishes impression ranges, per-platform ranges and first-shown dates for ads shown in the EU/EEA under the Digital Services Act. With `includeDetails: true` and an EU region, the actor returns them in `impressionsMin`, `impressionsMax`, `platformImpressions` and `regionsShown`. Outside the EU/EEA, Google does not publish them, so these fields are `null`.

**How far back does it go?**
As far back as the Transparency Center shows, which is about the last 400 days. A date range that is completely older than that returns a clear message and costs nothing.

**Why did my run return fewer ads than `maxAdsPerSearch`?**
Because the advertiser has fewer ads for that region and filters. The run status and log explain every early stop: no results, budget reached, or rate limiting.

**Can I track competitors over time?**
Yes. Turn on `onlyNewAds` and schedule the actor. Each run returns only the creatives that are new since the last run, so you only pay for new ads.

**Is scraping the Ads Transparency Center legal?**
The actor collects only public advertising data that Google publishes for transparency, and no personal data. You are responsible for using the data in line with the laws and terms that apply to you.

## Support

Open an issue in the actor's **Issues** tab. Bugs are usually fixed within 24 hours.

## StoreDoctor, Freelance Tools & AI Agent Ecosystem

- **Use via Apify MCP Server (Claude / Cursor / ChatGPT):** `https://mcp.apify.com/?tools=lunastudio/google-ads-transparency-scraper`
- **StoreDoctor AI ($0-Upfront Shopify GMC / GEO / EU EAA 48h Sprint):** [storedoctor.storedoctor-ai.workers.dev/sprint](https://storedoctor.storedoctor-ai.workers.dev/sprint?utm_source=apify&utm_medium=readme&utm_campaign=m3_ecosystem) — 10-currency PayPal checkout & Payoneer USD ACH (`XX-1737`) available.
- **Free `$0` Freelance & Merchant Web Apps:** [CraftApp Hub](https://craftapp-hub.pages.dev/?utm_source=apify) · [ScopeCraft SOW](https://scopecraft-sow-64z.pages.dev/?utm_source=apify) · [RateCraft Pricing](https://ratecraft-app.pages.dev/?utm_source=apify) · [DisputeKit Chargeback Pack](https://disputekit-app.pages.dev/?utm_source=apify)
- **Async Excel Kits & Custom Automation (Payoneer / Card):** [Contra Profile](https://contra.com/matias_correa_rnw0nibm?utm_source=apify)
