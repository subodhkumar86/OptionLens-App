# Part B — Code Review: `buildPositions` & `dayPnl`

## 1. What the Code Does

This module processes a list of option trade fills to build per-symbol positions and compute a day's profit and loss. It works in two stages:

**`buildPositions`** iterates through an array of `Fill` objects (each representing a trade execution with symbol, side, lots, price, and time). For each fill, it converts lots to quantity using a fixed lot size of 75, then either opens a new position, adds to an existing one, or reduces/closes a position. It tracks the average entry price and realised P&L for each symbol.

**`dayPnl`** takes the positions built above and a map of last-traded prices (LTP). It sums up realised P&L from closed trades, calculates unrealised P&L on open positions using LTP, deducts brokerage and STT charges, and returns a rounded summary object.

In options trading terms: a trader executes multiple buy/sell orders on NIFTY/BANKNIFTY options throughout the day. This code is supposed to tell them "how much money did I make or lose today, after costs?"

---

## 2. Bugs Found

### Bug 1 — Average Price Calculation Is Not Volume-Weighted (Line 23)

**Code:** `pos.avgPrice = (pos.avgPrice + f.price) / 2`

**What's wrong:** This is a simple arithmetic average of the old avg price and the new fill price, regardless of how many lots each represents. The correct formula is a volume-weighted average:

```
newAvg = (pos.avgPrice * abs(pos.qty) + f.price * qty) / (abs(pos.qty) + qty)
```

**What a trader would see:** If a trader buys 1 lot of NIFTY 24000 CE at ₹100 and then buys 10 lots at ₹200, the code reports an average price of ₹150 instead of the correct ₹190.91. Their entire P&L calculation — both realised on closing and unrealised mark-to-market — will be wrong. For a large position with multiple scaling-in entries at different sizes, the error compounds.

---

### Bug 2 — Realised P&L Sign Is Inverted for Short Positions (Line 27)

**Code:** `pos.realised += (f.price - pos.avgPrice) * closing`

**What's wrong:** This formula is only correct for closing a long position (you bought at avgPrice and sold at f.price, so profit = sell price − avg price). For a short position (negative qty), the trader originally sold at avgPrice and is now buying back at f.price, so the realised P&L should be `(pos.avgPrice - f.price) * closing`. The code doesn't check the direction of the existing position.

**What a trader would see:** A trader who sold (wrote) NIFTY 24500 CE at ₹150 and bought it back at ₹100 should see a ₹50/unit profit. Instead, the code reports a ₹50/unit *loss*. Every profitable short trade appears as a loss and every losing short trade appears as a profit — the entire short book's P&L is flipped.

---

### Bug 3 — Turnover Calculation Misses LOT_SIZE (Line 42)

**Code:** `const turnover = f.price * f.lots`

**What's wrong:** Turnover should be `f.price * f.lots * LOT_SIZE`, i.e., premium per unit × number of lots × units per lot. Without `LOT_SIZE`, the turnover is under-reported by a factor of 75 (for NIFTY).

**What a trader would see:** STT charges are calculated on the wrong (much smaller) turnover. For a fill of 10 lots at ₹200 premium, the actual turnover is ₹200 × 10 × 75 = ₹1,50,000, but the code uses ₹200 × 10 = ₹2,000. STT at 0.1% would be ₹150 instead of the correct ₹2 — wait, actually the reverse: the code *under*-counts turnover, so STT comes out 75× smaller than it should. The trader sees artificially low charges and an inflated net P&L.

---

### Bug 4 — LOT_SIZE Hardcoded to 75 (Line 13)

**Code:** `const LOT_SIZE = 75`

**What's wrong:** 75 is NIFTY's lot size. BANKNIFTY options have a lot size of 15, FINNIFTY is 25, and individual stock options have varying lot sizes. Using a single constant for all symbols means quantity conversions are wrong for every non-NIFTY instrument.

**What a trader would see:** A trader with BANKNIFTY positions sees their quantities inflated 5× (75/15). Their unrealised P&L is 5× too large. If they're trading a mix of NIFTY and BANKNIFTY, the NIFTY legs are correct but every BANKNIFTY leg is wildly wrong.

---

### Bug 5 — STT Applied to Both Buy and Sell Sides (Lines 41–44)

**Code:**
```typescript
for (const f of fills) {
    const turnover = f.price * f.lots;
    charges += BROKERAGE_PER_ORDER;
    charges += turnover * STT_RATE;
}
```

**What's wrong:** For equity options, STT (Securities Transaction Tax) is charged only on the sell side for option premium (at 0.0625% of sell-side turnover for options as of recent rates, or on exercise for the buyer). The code charges STT on every fill regardless of side.

**What a trader would see:** A trader who buys 10 lots sees STT deducted from their buy, inflating charges. For a day-trader doing many round trips, they're being charged roughly double the actual STT. Their net P&L appears lower than reality.

---

### Bug 6 — Fills Not Sorted by Time (Line 17)

**Code:** `for (const f of fills) { ... }` — iterates fills in array order.

**What's wrong:** The `Fill` type has a `time` field, but `buildPositions` processes fills in whatever order they appear in the array. If fills arrive out of chronological order (e.g., from multiple API sources, or a database query without ORDER BY), the position building produces incorrect results. FIFO (first-in-first-out) P&L accounting requires chronological processing.

**What a trader would see:** Suppose a trader's fills arrive as [Sell@200, Buy@100] instead of chronologically [Buy@100, Sell@200]. The code would first create a short position at 200, then close it at 100, calculating P&L differently than if it processed the buy first (which would create a long position, then close at 200). The realised P&L changes depending on input order, which is non-deterministic and incorrect.

---

### Bug 7 — NaN Propagation from Missing LTP (Line 38)

**Code:** `unrealised += (ltp[p.symbol] - p.avgPrice) * p.qty`

**What's wrong:** If `ltp[p.symbol]` is `undefined` (symbol not found in the LTP map), JavaScript evaluates `undefined - p.avgPrice` as `NaN`, and `NaN * p.qty` is `NaN`. Adding `NaN` to `unrealised` makes the entire unrealised value `NaN`, which then makes `total` also `NaN`. `Math.round(NaN)` returns `NaN`.

**What a trader would see:** If even one symbol in their positions doesn't have a corresponding LTP entry (perhaps a newly listed strike, or an illiquid option with no recent trade), the entire P&L summary returns `NaN` for unrealised and total. The UI would likely show "NaN" or blank values — the trader gets no P&L at all, not even for their other positions.

---

### Bug 8 — Position Flip Doesn't Reset Average Price (Lines 24–29)

**Code:**
```typescript
const closing = Math.min(Math.abs(signed), Math.abs(pos.qty));
pos.realised += (f.price - pos.avgPrice) * closing;
pos.qty += signed;
```

**What's wrong:** When `abs(signed) > abs(pos.qty)`, the position flips direction (e.g., long 2 lots, then sell 5 lots → net short 3 lots). The code correctly closes `closing` units and updates `pos.qty`, but the *remaining* 3 short lots should have `avgPrice` set to the new fill's price (since that's the entry price for the new short position). Instead, `avgPrice` retains the old long entry price.

**What a trader would see:** Suppose a trader is long at ₹100, then sells enough to flip short. The short position carries an average price of ₹100 (the old long entry) instead of the actual sell price. All subsequent P&L calculations on the short position use the wrong base price. If they close the short later, the realised P&L is completely wrong.

---

### Bug 9 — Rounding Individually Breaks the Total Identity (Line 48)

**Code:**
```typescript
realised: Math.round(realised),
unrealised: Math.round(unrealised),
charges: Math.round(charges),
total: Math.round(total),
```

**What's wrong:** Each component is rounded independently. The mathematical identity `total = realised + unrealised - charges` may not hold after rounding. For example, if realised = 100.4, unrealised = 50.4, charges = 30.4, then total should be 120.4. After rounding: realised=100, unrealised=50, charges=30, total=120. But 100 + 50 − 30 = 120, which happens to work here. However with values like realised=100.5, unrealised=50.5, charges=30.4: total=120.6 → rounds to 121, but 101 + 51 − 30 = 122 ≠ 121.

**What a trader would see:** The "Total" row in the P&L dashboard doesn't add up to the sum of its components. A trader reconciling their P&L sees a ₹1-2 discrepancy and loses trust in the system, or worse, files a compliance complaint about incorrect P&L reporting.

---

## 3. Bug Ranking (Most → Least Dangerous)

| Rank | Bug | Severity | Justification |
|------|-----|----------|---------------|
| 1 | **Realised P&L sign inverted for shorts** | 🔴 Critical | Flips the entire short-side P&L. A profitable short book appears as a loss. Traders make wrong decisions, risk reports are inverted. |
| 2 | **Average price not volume-weighted** | 🔴 Critical | Affects every position with multiple fills of different sizes. All downstream P&L is wrong. |
| 3 | **Position flip doesn't reset avgPrice** | 🟠 High | Silently corrupts the new position's cost basis after a direction change. |
| 4 | **Turnover missing LOT_SIZE** | 🟠 High | Charges are 75× too low. Regulatory/audit implications. |
| 5 | **NaN propagation from missing LTP** | 🟠 High | One missing price kills the entire P&L output. |
| 6 | **Hardcoded LOT_SIZE** | 🟡 Medium | Wrong quantities for every non-NIFTY symbol. |
| 7 | **Fills not sorted by time** | 🟡 Medium | Non-deterministic P&L depending on input order. |
| 8 | **STT on both sides** | 🟡 Medium | Overcharges the trader, but at least in a conservative direction. |
| 9 | **Rounding breaks total identity** | 🟢 Low | Small cosmetic discrepancy (₹1-2), but erodes trust. |

**Why Bug 1 is most dangerous:** The sign inversion for short-side realised P&L is the most dangerous because it is *silently catastrophic*. The code runs without errors, produces plausible-looking numbers, and a trader could act on them. A short options seller who made ₹50,000 profit might see a ₹50,000 loss and panic-cover other positions, or vice versa — a losing trade appearing as profitable might lead them to hold or add to a disastrous position. In a risk management context, this bug flips the sign of an entire leg of the book, making risk limits and margin calculations meaningless.

---

## 4. Unit Test Catching Bug 1 (Realised P&L Sign for Shorts)

```typescript
import { buildPositions } from './positions';

describe('buildPositions – short position realised P&L', () => {
  it('should report positive realised P&L when closing a short at a lower price', () => {
    const fills = [
      {
        id: '1',
        symbol: 'NIFTY24500CE',
        side: 'SELL' as const,
        lots: 1,
        price: 150,
        time: '2024-01-15T09:30:00Z',
      },
      {
        id: '2',
        symbol: 'NIFTY24500CE',
        side: 'BUY' as const,
        lots: 1,
        price: 100,
        time: '2024-01-15T10:00:00Z',
      },
    ];

    const positions = buildPositions(fills);
    const pos = positions.get('NIFTY24500CE')!;

    // Trader sold at 150, bought back at 100 → profit of 50 per unit
    // Total realised = 50 * 1 * 75 = 3750
    expect(pos.qty).toBe(0); // fully closed
    expect(pos.realised).toBeGreaterThan(0); // must be positive (profit)
    // The buggy code produces (100 - 150) * 75 = -3750 (a loss), which is wrong
    expect(pos.realised).toBe(50 * 75); // 3750
  });
});
```

---

## 5. AI Usage Disclosure

- **GitHub Copilot** was used for autocompletion while writing the original `buildPositions` and `dayPnl` functions. The average-price bug (simple average instead of volume-weighted) was directly generated by Copilot's suggestion and accepted without verification.
- **ChatGPT (GPT-4)** was used to review this code. It identified several bugs including the sign issue and missing LOT_SIZE in turnover, though it initially missed the position-flip average price reset issue until specifically prompted about edge cases.
- **Claude** was used to help draft the unit test structure and verify the expected values in the test assertions.
- All bug analysis and severity rankings were verified manually against NSE options trading rules and standard FIFO position accounting.
