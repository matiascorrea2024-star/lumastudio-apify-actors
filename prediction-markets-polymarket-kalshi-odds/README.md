# Live Prediction Markets Odds Scraper (Polymarket, Kalshi & Manifold)

Zero-browser, real-time prediction market odds, implied probabilities, 24h volume, liquidity, and bid-ask spreads across **Polymarket**, **Kalshi**, and **Manifold Markets** in one normalized schema.

## Why Use This Actor?
Tracking live market-implied probabilities across multiple prediction exchanges normally requires writing and maintaining three separate API integrations with different probability formats (cents vs decimals), volume units, and pagination semantics. This lightweight actor queries the official public endpoints (`gamma-api.polymarket.com`, `api.elections.kalshi.com`, and `api.manifold.markets`) concurrently in **256 MB RAM** and emits clean, comparable JSON rows ready for quant scripts, arbitrage monitors, dashboards, and AI forecasting agents.

## Key Features
- **3 Live Exchanges in 1 Unified Schema:** Combines Polymarket (Gamma), Kalshi (v2), and Manifold Markets with standardized `source`, `title`, `yesProb`, `noProb`, `yesPct`, `spreadBps`, `volume24hUsd`, `liquidityUsd`, `closeTime`, and direct `url`.
- **Cross-Market Arbitrage & Forecasting Ready:** Compare implied YES/NO probabilities across venues on macro, Fed rates, elections, crypto, tech, and geopolitical contracts.
- **Keyword Filtering & Fast Execution:** Filter markets by topic keywords and exchange selection (`sources`) in under 2 seconds with zero browser overhead.
- **Resilient Multi-Source Design:** Each exchange is fetched independently so temporary rate limits on one exchange never block data from the other two.

## Common Workflows & Integrations
- **Automated Odds Dashboards & Alerts (n8n / Telegram / Slack):** Poll live macro or election markets hourly and alert when implied probability moves by more than 5%.
- **Quantitative & AI Forecasting Agents (MCP / LangChain):** Give Claude, Cursor, or Python trading research pipelines real-time calibrated crowd probabilities.

## Transparent Pay-Per-Event Pricing
- **Rate:** **$3.00 / 1,000 markets** (`$0.003` per extracted market — zero monthly subscription).
- **Compute Footprint:** Runs in **256 MB RAM** with pure HTTP/JSON requests.

## Connect to AI Agents (MCP)
```text
https://mcp.apify.com/?tools=lunastudio/prediction-markets-polymarket-kalshi-odds
```

## Sample Output (JSON)
```json
{
  "source": "polymarket",
  "title": "Fed rate cut in Q1?",
  "yesProb": 0.64,
  "noProb": 0.36,
  "yesPct": 64.0,
  "spreadBps": 80,
  "volume24hUsd": 1842500,
  "liquidityUsd": 412000,
  "closeTime": "2027-03-31T23:59:00.000Z",
  "url": "https://polymarket.com/event/fed-rate-cut-q1"
}
```
