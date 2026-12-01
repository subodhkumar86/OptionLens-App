# OptionLens 🔍

A full-stack options strategy analyser for Indian index options (NIFTY, BANKNIFTY). Upload an option chain, build multi-leg strategies, and instantly see payoff diagrams, Greeks, breakevens, and AI-powered explanations.

## ✨ Features

- **JWT Auth** – Secure sign-up/login with hashed passwords
- **CSV Upload** – Upload option chain snapshots with validation (rejects bid > ask, negative prices, duplicate strike+type)
- **Strategy Builder** – Build 1–4 leg strategies with presets (Long Straddle, Bull Call Spread, Iron Condor)
- **Black-Scholes Engine** – IV solver (Newton-Raphson + bisection fallback), full Greeks (Δ, Γ, Θ, ν)
- **Payoff Charts** – Expiry payoff + today's P&L curve, exact breakevens, max profit/loss (including "Unlimited")
- **AI Explain** – "Explain this strategy" button using LLM (OpenAI) with mock fallback
- **Unit Tested** – Engine tests with hand-verified results

## 🏗️ Architecture

```
OptionLens/
├── api/                    # NestJS REST API
│   ├── src/
│   │   ├── auth/           # JWT authentication (bcrypt, passport-jwt)
│   │   ├── chain/          # Option chain upload & validation
│   │   ├── strategy/       # Strategy CRUD & computation
│   │   ├── engine/         # Pure TypeScript pricing engine (no DB/HTTP)
│   │   │   └── pricing.engine.ts  ← Black-Scholes, IV solver, payoff, Greeks
│   │   ├── explain/        # AI explanation service (real + mock provider)
│   │   ├── prisma/         # Prisma service (PostgreSQL)
│   │   └── common/         # Global exception filter
│   ├── prisma/schema.prisma
│   └── test/engine.spec.ts
├── web/                    # Next.js 14 (App Router) frontend
│   └── src/
│       ├── app/            # Pages: login, register, dashboard, results
│       ├── components/     # PayoffChart, StrategyBuilder
│       └── lib/api.ts      # Axios API client
├── docker-compose.yml
├── sample_chain.csv        # Sample NIFTY option chain for testing
├── REVIEW.md               # Part B: AI code review
├── ANSWERS.md              # Part C: Written answers
└── AI_USAGE.md
```

### Tech Stack

| Layer        | Technology                              |
|--------------|-----------------------------------------|
| Frontend     | Next.js 16 (App Router), Tailwind CSS, Recharts |
| Backend      | NestJS, TypeScript (strict)             |
| Database     | MongoDB (Prisma for Users/Strategies/Legs + Mongoose for Chain & Result Snapshots) |
| AI           | OpenAI API (GPT-4o-mini) + mock fallback|
| Auth         | JWT + bcrypt                            |
| Testing      | Jest                                    |
| Deployment   | Docker Compose                          |

## 🚀 Quick Start

### With Docker (recommended)

```bash
# Clone and start everything
cp api/.env.example api/.env   # Edit values as needed
docker compose up --build
```

The app will be available at:
- **Frontend**: http://localhost:3000
- **API**: http://localhost:3001

### Without Docker (local dev)

You'll need MongoDB (local or MongoDB Atlas) running.

```bash
# API
cd api
cp .env.example .env
# Edit .env: set MONGODB_URI to your local or Atlas instance
npm install
npx prisma db push
npm run start:dev

# Web (in another terminal)
cd web
npm install
npm run dev
```

### Demo Login

After starting, register a new account or use:
- **Email**: demo@optionlens.com
- **Password**: Demo1234!

### Sample CSV

Use `sample_chain.csv` in the project root for testing. Upload it with:
- **Symbol**: NIFTY
- **Expiry**: 2027-01-29
- **Spot**: 24000
- **Lot Size**: 50
- **Snapshot Time**: 2026-12-30T10:00:00+05:30

## 🧮 How the Engine Works

### Bull Call Spread – Hand Calculation

**Setup**: NIFTY spot = 24,000, lot size = 50, expiry = 2027-01-29

| Leg | Side | Type | Strike | Premium (LTP) |
|-----|------|------|--------|----------------|
| 1   | BUY  | CE   | 24,000 | ₹210           |
| 2   | SELL | CE   | 24,500 | ₹35            |

**Net premium (debit)**: ₹210 − ₹35 = ₹175 per unit

**Net premium paid**: ₹175 × 1 lot × 50 = **₹8,750**

**Max profit**: (24,500 − 24,000 − 175) × 50 = (500 − 175) × 50 = 325 × 50 = **₹16,250**
*(Occurs when NIFTY ≥ 24,500 at expiry)*

**Max loss**: 175 × 50 = **₹8,750** (the premium paid)
*(Occurs when NIFTY ≤ 24,000 at expiry)*

**Breakeven**: 24,000 + 175 = **₹24,175**
*(At expiry, the long 24,000 CE is worth ₹175, exactly offsetting the premium paid)*

### Key formulas

- **Black-Scholes**: $C = S \cdot N(d_1) - K e^{-rT} N(d_2)$
  - $d_1 = \frac{\ln(S/K) + (r + \sigma^2/2)T}{\sigma\sqrt{T}}$, $d_2 = d_1 - \sigma\sqrt{T}$
- **IV solver**: Newton-Raphson with bisection fallback, convergence to 1e-6
- **Time to expiry**: From snapshot time to 15:30 IST on expiry date, in years (calendar days ÷ 365)

### Decimal, Rounding & Time Zone Handling

- **Decimals**: All prices in native JS `number` (IEEE 754 double). For display, we use `toFixed(2)`. For engine calculations, we keep full precision.
- **Rounding**: Greeks displayed to 4 decimal places, prices to 2. Breakevens rounded to 2 decimals.
- **Time zones**: All times stored as UTC `Date` objects. Expiry close is hardcoded to 15:30 IST (UTC+5:30 = 10:00 UTC). The `timeToExpiry()` function handles the conversion.

## 🧪 Running Tests

```bash
cd api
npm test
```

Tests cover:
- ✅ BS pricing vs known values (Hull textbook)
- ✅ Put–call parity
- ✅ IV solver round-trip
- ✅ IV solver edge cases (below intrinsic → null)
- ✅ Iron condor: max profit, max loss, both breakevens
- ✅ Short straddle: "Unlimited" loss
- ✅ Time-to-expiry calculation
- ✅ Individual leg payoff at expiry

## 📝 Known Limitations

1. **No live data feed** – chains are uploaded via CSV; no real-time market connection.
2. **No dividend handling** – Black-Scholes assumes no dividends (as spec'd).
3. **Single IV per leg** – each leg uses its own solved IV; no smile interpolation. See ANSWERS.md Q4 for how to improve.
4. **No portfolio-level risk** – strategies are independent; no cross-strategy Greeks.
5. **No historical P&L** – only snapshot-based analysis.
6. **Mock AI** – Without `OPENAI_API_KEY`, the explain feature uses a template-based mock.

## 🔧 Important Design Choices

- **Engine as a pure module**: `pricing.engine.ts` has zero imports from NestJS, Prisma, or Mongoose. It can be tested, reused, or extracted without touching infrastructure.
- **Tailwind CSS**: Chosen for rapid styling with consistent design tokens, no CSS-in-JS overhead.
- **Recharts**: Lightweight, React-native charting. Renders payoff curves with minimal config.
- **Prisma + Mongoose on MongoDB**: Prisma provides type-safe queries for users, strategies, and legs; Mongoose handles option chain snapshots and computed result snapshots. (Scope note: unified on MongoDB for single-database deployment; switching `schema.prisma` back to `postgresql` is a 1-line change.)
- **Config-driven risk-free rate**: Via `RISK_FREE_RATE` env var, default 6.5%.

## 📄 License

This project was built as a technical assessment and is not intended for production trading.
