# Live Prediction Markets Odds Scraper (Polymarket, Kalshi & Manifold)

Zero-browser, real-time prediction market odds, implied probabilities, 24h volume, liquidity, and bid-ask spreads across **Polymarket**, **Kalshi**, and **Manifold Markets**.

## Key Features
- **3 Live Prediction Exchanges in 1 Run ($3 / 1,000 markets):** Pay-Per-Event billing (`market-extracted` @ `$0.003`) using official public market APIs (`gamma-api.polymarket.com`, `api.elections.kalshi.com`, `api.manifold.markets`).
- **Arbitrage & Quantitative Research Ready:** Standardized `yesProb`, `noProb`, `yesPct`, `spreadBps`, `volume24hUsd`, `liquidityUsd`, `closeTime`, and direct market URLs.
- **Keyword Filtering & Fast Execution:** Filter markets by topic (elections, macro, crypto, sports, tech) in under 2 seconds with `256 MB` RAM.
