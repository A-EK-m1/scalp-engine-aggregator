# S.C.A.L.P. — Engine Demo

> *"Construire lentement ce que le marché ne peut pas copier rapidement."*

**Système · Contrôle · Asymétrie · Liquidités · Protection**

A public demonstration of the architectural principles behind S.C.A.L.P. — a multi-strategy algorithmic signal aggregator operating on regulated markets. This repo shows the system's design, not its edge.

---

## What S.C.A.L.P. is (and isn't)

S.C.A.L.P. is **not** a trading bot you activate and forget. It is a signal aggregation engine with a strict philosophical backbone:

| Pillar | Meaning |
|--------|---------|
| **S**ystème | Infrastructure built to last, evolve, and extend |
| **C**ontrôle | Risk control always takes precedence over gain maximization |
| **A**symétrie | Markets present readable imbalances — the engine captures them |
| **L**iquidités | Analysis targets real capital flows, not surface noise |
| **P**rotection | Every position is managed as if the capital is irreplaceable |

The engine **detects**. The user **decides**. Filters (ESG, Halal, risk tolerance) belong to the user profile — never to the algorithm.

---

## Core Architecture: LAB / LIVE Separation

```
                    ┌─────────────────────────────────┐
                    │         MARKET FEED              │
                    └──────────────┬──────────────────┘
                                   │ raw price data
                                   ▼
              ┌────────────────────────────────────────┐
              │              LAB ENVIRONMENT           │
              │  ┌──────────┐  ┌──────────┐           │
              │  │Strategy A│  │Strategy B│  ...       │
              │  └────┬─────┘  └────┬─────┘           │
              │       └──────┬───────┘                 │
              │              ▼                         │
              │       [ ALL SIGNALS ]                  │
              │    No capital constraint               │
              │    Market thermometer                  │
              └──────────────┬─────────────────────────┘
                             │
                    [ CONFLUENCE FILTER ]
                    Min. signal alignment
                    required to pass
                             │
                             ▼
              ┌────────────────────────────────────────┐
              │             LIVE ENVIRONMENT           │
              │                                        │
              │   ┌──────────────────────────────┐    │
              │   │      RISK MANAGER            │    │
              │   │  position size / stop / R:R  │    │
              │   └──────────────┬───────────────┘    │
              │                  ▼                    │
              │          [ POSITION OPENED ]          │
              │          Pre-defined capital          │
              │          Forward-test conditions      │
              └────────────────────────────────────────┘
```

### Why this separation?

Confusing detection with execution is one of the most common causes of discipline loss in algorithmic systems. When market pressure is high, a system that blends analysis and execution tends to override its own rules.

Isolating them structurally ensures that an active market never corrupts the quality of analysis.

**LAB** = the radar. It runs continuously, captures every signal, and tells you if conditions are favorable or hostile — regardless of whether you act.

**LIVE** = the forward-test. It only retains high-confluence opportunities and models execution against a pre-defined capital with strict risk management.

---

## Repo Structure

```
scalp-engine-demo/
│
├── core/
│   ├── lab.js              # LAB engine — signal aggregation, no capital filter
│   ├── live.js             # LIVE engine — confluence filter + execution model
│   └── market-edge.js      # Market Edge Index — overall condition scoring
│
├── risk/
│   ├── position-sizing.js  # Kelly-derived position sizing
│   ├── stop-manager.js     # Static (V1) and dynamic (V2) stop logic
│   └── rr-filter.js        # Minimum risk/reward ratio enforcement
│
├── strategies/
│   ├── trend-follow.js     # Trend-following signal module
│   ├── mean-reversion.js   # Mean-reversion signal module
│   └── _strategy.interface.js  # Interface contract all strategies must implement
│
├── data/
│   ├── mock-feed.json      # Simulated OHLCV data for demo
│   └── feed-loader.js      # Normalizes price feed format
│
├── utils/
│   ├── logger.js           # Structured logging
│   └── validate.js         # Input validation helpers
│
├── docs/
│   ├── lab-vs-live.md      # Deep-dive on the LAB/LIVE philosophy
│   ├── risk-model.md       # Risk management approach explained
│   └── v1-vs-v2.md         # What changed between V1 and V2
│
├── demo.js                 # Run a full LAB+LIVE cycle on mock data
├── package.json
├── .env.example
└── .gitignore
```

---

## Getting Started

```bash
git clone https://github.com/your-handle/scalp-engine-demo
cd scalp-engine-demo
npm install

# Run the demo on mock data
node demo.js
```

Expected output:
```
[LAB]  AAPL  — Signal detected: TREND_FOLLOW (strength: 0.74)
[LAB]  AAPL  — Signal detected: MEAN_REV (strength: 0.41)
[LAB]  MSFT  — Signal detected: TREND_FOLLOW (strength: 0.61)
[LIVE] AAPL  — Confluence threshold met (2/2 strategies aligned)
[RISK] AAPL  — Position size: 4.2 shares | Stop: $171.20 | R:R: 2.3
[LIVE] MSFT  — Below confluence threshold. Skipped.
```

---

## Module Overview

### `core/lab.js` — The Radar
Runs all registered strategies against the price feed simultaneously. No capital filter. No confluence requirement. Every detected signal is logged. This is the market thermometer — it tells you if conditions are globally favorable or hostile.

### `core/live.js` — The Forward-Test
Takes LAB signals and applies two filters before considering execution:
1. **Confluence filter** — minimum number of aligned strategies
2. **Risk manager** — validates position size, stop distance, and R:R ratio

Only positions that pass both filters are "executed" (simulated).

### `risk/position-sizing.js` — Capital Protection
Position size is never fixed. It is calculated from:
- Available capital
- Risk percentage per trade (user-defined, max 1-2%)
- Distance to stop-loss in price units

This ensures a single losing trade never exceeds the user's defined risk tolerance, regardless of price volatility.

### `strategies/_strategy.interface.js` — The Contract
Every strategy module must implement the same interface. This is the architectural guarantee that adding a new strategy never requires changes to `lab.js` or `live.js`.

---

## The Discipline Principle

> *"V2 refused to take a position for over a month after calibration. That's not a bug — it's proof the system is disciplined."*

A signal engine that trades only when conditions are strictly met is worth more than one that trades to justify its existence. The LAB/LIVE separation enforces this at the architectural level: the LIVE environment has no way to "lower the bar" under pressure, because the bar is defined outside of it.

---

## What This Repo Covers vs. What It Doesn't

| Topic | In this repo? |
|-------|--------------|
| LAB/LIVE architectural separation | ✅ |
| Position sizing & stop logic | ✅ |
| Multi-strategy signal aggregation | ✅ |
| Confluence filtering | ✅ |
| Market Edge Index concept | ✅ |
| Actual trading strategies (edge) | ❌ Proprietary |
| Live broker API integration | ❌ Not in scope |
| Full QS-01 performance data | ❌ See scalpnx.com/archives |

---

## Disclaimer

S.C.A.L.P. is a signal analysis and research tool. Nothing in this repository constitutes financial advice. Signals generated by this engine are for informational and educational purposes only. Trading involves significant risk of capital loss.

---

*Built by A. E-K · 2025–2026 · [scalpnx.com](https://scalpnx.com)*
