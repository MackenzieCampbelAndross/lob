# Limit Order Book (LOB) & Matching Engine Simulator

A deterministic, browser-native Central Limit Order Book (CLOB) and Price-Time Priority (FIFO) matching engine simulator built with React, TypeScript, Vite, and Tailwind CSS v4.

## Core Capabilities

- **Price-Time Priority (FIFO) Matching Engine** (`src/engine/matchingEngine.ts`):
  - Order types: `LIMIT`, `MARKET`, `IOC` (Immediate-or-Cancel), and `FOK` (Fill-or-Kill)
  - Partial fills, maker-price execution, resting order cancellation, and strict sequence ordering
  - Real-time metrics: Best Bid/Ask, Spread (USD & bps), Mid-Price, Session VWAP, and Book Imbalance
- **Deterministic Order-Flow Replay**:
  - Seeded Mulberry32 PRNG supporting Play, Pause, Single-Step, Speed (1x/2x/5x), and Reset
  - Built-in market regime presets (`AAPL/USD Balanced`, `NVDA/USD Thin Volatile`, `BTC/USD Bid-Heavy`)
- **Terminal UI & Scenario Persistence**:
  - Interactive Bid/Ask Order Book Ladder with cumulative depth bars (click any level to populate ticket)
  - SVG Cumulative Market Depth Chart with hover crosshair
  - Trades Tape, Resting Orders (with one-click cancel), Order History, and Engine Event Log
  - JSON Scenario Export / Import

## Development

```bash
npm install
npm run dev
npm run build
```
