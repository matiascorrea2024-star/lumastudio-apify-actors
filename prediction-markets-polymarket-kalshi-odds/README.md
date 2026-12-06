# Live Prediction Markets Odds Scraper (Polymarket, Kalshi & Manifold)

Zero-browser, real-time prediction market odds, implied probabilities, 24h volume, liquidity, and bid-ask spreads across **Polymarket**, **Kalshi**, and **Manifold Markets**.

## Key Features
- **3 Live Prediction Exchanges in 1 Run ($3 / 1,000 markets):** Pay-Per-Event billing (`market-extracted` @ `$0.003`) using official public market APIs (`gamma-api.polymarket.com`, `api.elections.kalshi.com`, `api.manifold.markets`).
- **Arbitrage & Quantitative Research Ready:** Standardized `yesProb`, `noProb`, `yesPct`, `spreadBps`, `volume24hUsd`, `liquidityUsd`, `closeTime`, and direct market URLs.
- **Keyword Filtering & Fast Execution:** Filter markets by topic (elections, macro, crypto, sports, tech) in under 2 seconds with `256 MB` RAM.

## Transparent Pricing & Zero-Browser Efficiency
- **Rate:** $3.00 / 1,000 markets (`$0.003/market`) (Pay-Per-Event — zero monthly subscription required).
- **Footprint:** Lightweight HTTP/JSON architecture running in **256 MB RAM** (minimal platform compute cost).

## Connect to AI Agents (Claude / Cursor / MCP)
Use directly via the official Apify MCP Server:
```text
https://mcp.apify.com/?tools=lunastudio/prediction-markets-polymarket-kalshi-odds
```

## Sample Output (JSON)
```json
{"exchange":"polymarket","question":"Fed rate cut in Q1?","yesPrice":0.64,"volume24h":1842500,"url":"https://polymarket.com/..."}
```
