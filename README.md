# FearlessEdge — League of Legends Bo5 Fearless Draft & Macro Scouting Engine

[![CI & Deploy Pages](https://github.com/webinstudio-plugins/cloud9-fearless-edge/actions/workflows/ci-deploy.yml/badge.svg)](https://github.com/webinstudio-plugins/cloud9-fearless-edge/actions/workflows/ci-deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-00aeef.svg)](LICENSE)

**Live Zero-Key Demo:** https://webinstudio-plugins.github.io/cloud9-fearless-edge/

Built by **Webin Studio** for the **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (*Category 2: League of Legends* + *Best AI-Powered Workflow Story*).

---

## Why FearlessEdge?

Under **Bo5 Hard Fearless Draft**, every champion picked by either team in Game *k* is permanently removed for Games *k+1 … 5*. By Game 5 (*Silver Scrapes*), **40 pro-meta champions are permanently locked out** before Ban 1 even starts. Traditional single-game draft tools ignore cross-game champion-pool collapse, lookahead pocket-pick preservation, and the separation between pre-game draft equity and actual in-game execution.

**FearlessEdge** is a 100% static, zero-backend, zero-API-key esports coaching war room engineered for immediate judge and coach evaluation in a single browser click.

---

## Core Capabilities

1. **Full Bo5 Hard Fearless Draft Simulator (Games 1–5)**
   - Enforces the exact 20-step official tournament draft sequence (`Ban Phase 1 → Pick Phase 1 → Ban Phase 2 → Pick Phase 2`).
   - Tracks cumulative Fearless locks across Games 1 → 5 (picks permanently lock; bans from prior games remain available in later games).
   - Automatic exact backtracking role resolver for multi-role flex champions (`Aurora`, `Jayce`, `Poppy`, `Maokai`, `Sylas`, `Yone`, `Corki`, `Tristana`, `Gragas`, `Gwen`, `Skarner`, `Taliyah`) plus interactive manual role swapping.
   - Bundled **72-champion verified pro-meta dataset** paired with live non-blocking **Riot Data Dragon CDN** portrait & patch sync (graceful offline monogram fallback with zero console errors).

2. **Deterministic Monte Carlo Win-Probability Engine (`N = 2,000` rollouts `< 20ms`)**
   - Seeded Mulberry32 PRNG derived from board fingerprint guarantees deterministic reproducibility.
   - Models 3 stochastic match-pace regimes (*Early Snowball 0–15m*, *Mid Objective Teamfight 15–28m*, *Late 5v5 Scaling 28m+*) plus AP/AD/True damage balance penalties, Engage/Peel ceiling, pro Synergy/Counter matrices, and Player Comfort Mastery.
   - Strict `[5%, 95%]` bounds, 95% confidence interval, and live 10-bin simulated margin histogram.

3. **AI Draft Coach with Game 4–5 Lookahead Preservation**
   - Ranks Top-3 legal **Picks** or **Bans** at every turn with explicit coaching rationales.
   - Applies a **Fearless Lookahead Pool Preservation Penalty** when burning your own player's last S-tier comfort pocket early in Games 1–3, and awards a **Fearless Pinch Bonus** when stealing or denying an opponent's Comfort Cliff pick.

4. **Champion Pool Exhaustion Matrix & Comfort Cliff Radar**
   - Plots Games 1–5 aggregate comfort decay curves (`0–100%`) comparing both rosters against a `50%` Comfort Cliff threshold.
   - Highlights `CRITICAL` and `WARNING` role cliffs across Top, Jungle, Mid, Bot, and Support.

5. **GRID Esports Telemetry Adapter (`grid-lol-v1`) & Macro Attribution**
   - Ships with 3 one-click preloaded pro Bo5 presets (`C9 vs T1 · Game 3`, `C9 vs Gen.G · Silver Scrapes Game 5`, `C9 vs G2 · Clean Game 1`) plus an interactive **Custom GRID JSON Loader** with strict schema validation.
   - Visualizes Gold-Diff timelines with Voidgrub/Herald/Drake/Atakhan/Baron markers, 4×4 Objective Control Heatmaps, and **Gold-Diff@15 vs Draft-Equity Attribution** (separating pre-game draft edge from in-game execution delta).

6. **1-Click Exportable Coach Scouting Brief (Markdown / JSON / Print)**
   - Exports a complete pre-series or mid-series scouting report directly synced to the live Bo5 board.

---

## Architecture

```mermaid
flowchart LR
  DD["Riot Data Dragon CDN (Free, Optional Live Sync)"] --> UI["Broadcast War Room UI (TypeScript + SVG)"]
  META["Bundled 72-Champ Pro Meta + Synergy/Counter Matrix"] --> DRAFT["Bo5 Hard Fearless State Machine"]
  GRID["GRID grid-lol-v1 JSON Telemetry (3 Presets + Custom Loader)"] --> ADAPTER["GRID Schema Validator & Attribution Engine"]
  DRAFT --> MC["Deterministic Monte Carlo Solver (N=2,000 <20ms)"]
  DRAFT --> POOL["Games 1-5 Pool Exhaustion & Cliff Radar"]
  MC --> REC["AI Draft Coach (Top-3 Picks/Bans + Preservation Lookahead)"]
  POOL --> REC
  MC --> UI
  REC --> UI
  POOL --> UI
  ADAPTER --> UI
  UI --> BRIEF["1-Click Coach Scouting Brief (.md / .json / Print)"]
```

---

## Local Development & Verification

Requires Node.js `>= 20`.

```bash
npm install
npm run typecheck   # Strict TypeScript compilation check
npm test            # 37 automated Vitest tests (Fearless invariants, MC bounds/speed, GRID validation)
npm run build       # Production static bundle -> dist/
npm run dev         # Local dev server
```

---

## Project Structure

```text
src/
├── data/
│   ├── champions.ts       # 72 verified Riot Data Dragon pro-meta champion profiles
│   ├── ddragon.ts         # Non-blocking live Data Dragon version sync with fallback
│   ├── matchups.ts        # Pro synergy pairs & hard-counter edge matrix
│   └── presets.ts         # 3 one-click Bo5 series + GRID telemetry presets
├── engine/
│   ├── types.ts           # Strict TypeScript domain model
│   ├── fearlessDraft.ts   # 20-step draft state machine, flex resolver, Bo5 Fearless invariant
│   ├── monteCarlo.ts      # Seeded N=2,000 rollout solver & 7-dimension breakdown
│   ├── poolExhaustion.ts  # Games 1-5 comfort decay curves & cliff alerts
│   ├── recommender.ts     # Top-3 AI Pick/Ban recommender with preservation lookahead
│   ├── gridAdapter.ts     # grid-lol-v1 JSON validator, heatmap & GD@15 attribution
│   └── briefExporter.ts   # Markdown & JSON Coach Scouting Brief exporter
├── styles/
│   └── main.css           # Dark broadcast war-room design system
└── ui/
    ├── app.ts             # Zero-dependency TypeScript view controller
    ├── charts.ts          # Crisp custom SVG charts (Histogram, Exhaustion, Gold Timeline)
    └── icons.ts           # Consistent 1.5px stroke SVG iconography
tests/                     # 37 automated Vitest unit & integration tests
```

---

## License

MIT License — Copyright (c) 2026 **Webin Studio** (`support@webinstudio.co.kr`).
