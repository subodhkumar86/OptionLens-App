# Part C — Written Answers

## Question 1: System Design — Greeks Computation at Scale

**How would you design a system that computes Greeks (delta, gamma, theta, vega) in real-time for 2,000 concurrent users viewing live option chains?**

The key insight is that Greeks are properties of individual strikes, not individual users. If 2,000 users are all looking at the NIFTY 24000 CE expiring next Thursday, they all need the same delta. So we compute per-strike, not per-user.

**Architecture:**

The system uses a three-tier pipeline. First, a **Market Data Ingestion** layer subscribes to the exchange feed and publishes spot price and option LTP updates to a Redis Pub/Sub channel. Second, a **Greeks Compute Engine** (a dedicated worker pool) listens for price updates and recomputes Greeks for every active strike using Black-Scholes (or a binomial model for American-style options). These computed Greeks are written into a **Redis hash** keyed by `{symbol}:{expiry}:{strike}:{type}`, with fields for delta, gamma, theta, vega, and IV. The compute engine throttles to avoid redundant recalculations — if spot moves less than ₹0.50, it skips.

Third, a **WebSocket Gateway** (or SSE endpoint) maintains persistent connections with all 2,000 users. When Redis publishes updated Greeks, the gateway pushes only the strikes each user is currently viewing (their subscribed chain/expiry). This avoids sending all 400+ strikes to every user.

**Scaling:** The compute engine is stateless and horizontally scalable — partition strikes across workers by expiry. Redis handles ~100K ops/sec easily. The WebSocket gateway scales behind a load balancer with sticky sessions. Total latency target: <200ms from spot price change to user seeing updated Greeks.

---

## Question 2: Problem Solving — Why Does My Delta Differ from Zerodha's?

**A user reports that OptionLens shows a different delta than Zerodha's Sensibull. What are the possible causes?**

Delta is computed from an options pricing model (typically Black-Scholes), and even small differences in inputs produce noticeably different outputs. Here are the causes, ranked by likelihood:

1. **Implied Volatility (IV) model differences:** OptionLens might compute IV from the option's LTP using a root-finding algorithm (Newton-Raphson on Black-Scholes), while Sensibull might use a smoothed volatility surface or a different model entirely (e.g., SABR). A 1-2% difference in IV can shift delta by 0.02-0.05.

2. **Spot price source:** OptionLens might use the last traded spot price, while Sensibull uses the futures price or a synthetic forward. For NIFTY options (European-style), using the futures price is theoretically more correct because it accounts for cost-of-carry.

3. **Risk-free rate assumption:** Black-Scholes requires a risk-free rate. OptionLens might use the RBI repo rate (6.5%), while Sensibull might use the T-bill rate or MIBOR. Even a 50bps difference changes delta for longer-dated options.

4. **Time-to-expiry calculation:** Does the system count calendar days or trading days? Does it account for the exact expiry time (3:30 PM IST)? A difference of even a few hours matters for near-expiry options where delta is very sensitive.

5. **Dividend assumptions:** For stock options, expected dividend yield shifts the forward price and thus delta. Different assumptions about upcoming dividends cause divergence.

6. **Lot size won't affect delta** (it's per-unit), but it affects position delta — a mismatch in lot sizes makes the total Greeks look wrong even if per-unit Greeks are identical.

---

## Question 3: Prompt Engineering — Analysing `explain.prompt.ts`

**Paste the prompt used in the explain service and explain the guardrails.**

Here is the prompt template from [`explain.prompt.ts`](file:///d:/OptionLens/api/src/explain/explain.prompt.ts):

```
You are a financial educator explaining an options strategy to a beginner investor.
Use only the numbers provided below. Do NOT invent any figures, percentages, or probabilities.
Do NOT give investment advice or recommend buying or selling.

Strategy: ${strategyName}
Underlying: ${symbol} (current price: ₹${spot})
Expiry: ${expiry}
Lot size: ${lotSize}

Legs:
  - BUY/SELL [lots] lot(s) of [symbol] [strike] Call/Put option: pay/receive ₹[premium] premium

Computed results (use these exact numbers):
- Net premium, Max profit, Max loss, Breakeven(s)
- Net delta, Net theta, Net vega

Please explain:
1. What the trader is betting on.
2. Best case scenario.
3. Worst case scenario.
4. How time passing affects the position.
5. How volatility changes affect the position.

Keep it simple, avoid jargon, and use the exact numbers above. Do not give investment advice.
```

**Guardrail 1 — Anti-Hallucination:** The prompt says "Use only the numbers provided below" and "use these exact numbers." All numerical values (premium, max profit/loss, breakevens, Greeks) are pre-computed by the pricing engine and injected into the prompt. The LLM cannot invent strike prices, profit figures, or probabilities because the instruction explicitly forbids it and provides all needed data.

**Guardrail 2 — Correct Direction for Sold Legs:** The leg description template explicitly says `"receive ₹X premium (you are the seller/writer)"` for SELL legs and `"pay ₹X premium (you are the buyer)"` for BUY legs. This prevents the LLM from confusing the direction — a common failure mode where the model says "you pay" for a sold leg.

**Guardrail 3 — No Investment Advice:** The prompt opens with "Do NOT give investment advice or recommend buying or selling" and closes with the same instruction. This double-bounding reduces the chance of the LLM slipping into advisory language like "you should" or "this is a good strategy."

**Example of a bad output (without these guardrails):**

> "This is a great strategy for the current market! You'll probably make around 80% of the time since NIFTY rarely moves more than 3%. I'd recommend selling 2 more lots to increase your income to ₹45,000. Your delta of 0.15 means you're safe."

This is dangerous: it invents a "80%" probability, recommends adding lots (investment advice), and misinterprets delta. The guardrails in our prompt prevent all three failure modes.

---

## Question 4: Research — Volatility Smile and Skew in Index Options

**Why does implied volatility vary across strikes, and why does using a flat IV for all strikes produce wrong Greeks?**

In the Black-Scholes model, implied volatility (IV) is assumed constant across all strikes and maturities. In reality, when you back out IV from observed market prices, you see a characteristic pattern: **the volatility smile or skew**.

For index options (NIFTY, S&P 500), the pattern is a **skew** rather than a symmetric smile — out-of-the-money (OTM) puts have significantly higher IV than ATM options, while OTM calls have slightly lower IV. This is sometimes called the "smirk." According to Hull (2018, *Options, Futures, and Other Derivatives*, 10th ed., Chapter 20), this skew became pronounced after the 1987 crash, as the market began pricing in the possibility of large downward jumps — so-called "crash risk" or "tail risk."

Empirical research by Rubinstein (1994, "Implied Binomial Trees," *Journal of Finance*, 49(3), pp. 771–818) demonstrated that the skew implies a risk-neutral distribution with fatter left tails than the lognormal distribution assumed by Black-Scholes. In plain terms, the market "knows" that crashes are more likely than the model assumes, so protective puts are expensive.

**Why flat IV is wrong:** If you use a single ATM IV (say 12%) for all strikes, your OTM put Greeks will be wrong. A NIFTY 23000 PE might trade at 18% IV in the market, but you're pricing it at 12%. Your model undervalues that put, underestimates its delta (it looks more OTM than it really is), and underestimates the portfolio's tail risk. For a strategy like a put spread, the two legs have *different* IVs — using a flat IV misestimates the spread's net premium, breakevens, and Greeks. A proper implementation should use the per-strike IV derived from market prices, or fit a volatility surface model (SVI, SABR).

**Sources:**
- [Investopedia — Volatility Smile](https://www.investopedia.com/terms/v/volatilitysmile.asp)
- [Cboe — Volatility Skew & Index Options](https://www.cboe.com/tradable_products/vix/skew/)
- Rubinstein, M. (1994), ["Implied Binomial Trees"](https://onlinelibrary.wiley.com/doi/10.1111/j.1540-6261.1994.tb00079.x), *Journal of Finance*, 49(3), pp. 771–818.

---

## Question 5: Non-Expert Explanation — The Risk of Selling Naked Straddles

**Explain to a non-finance friend why selling a naked straddle is risky, even though it "usually works."**

Imagine you run a small insurance company. You sell policies that pay out only if there's a natural disaster. Most months, nothing happens — you collect premiums, life is good. You feel like a genius. But when the earthquake hits, you owe more than everything you've earned in the last five years combined.

Selling a naked straddle is exactly like this. You simultaneously sell a call option and a put option at the same strike price — say, NIFTY at 24,000. You collect premium from both sides, let's say ₹30,000 total. Your bet is that NIFTY stays *near* 24,000 until expiry. If it does, both options expire worthless and you keep the full ₹30,000. This happens roughly 60-70% of the time for well-chosen straddles.

Here's the trap: your profit is *capped* at ₹30,000, but your loss is *unlimited* on the upside (if NIFTY rockets to 26,000, your sold call loses ₹2,000 per unit × 75 = ₹1,50,000) and very large on the downside. One bad week — a war, an election shock, a global crisis — can wipe out months of collected premiums.

The psychology is what makes it dangerous. After 8 winning months of steady ₹30,000 income (₹2,40,000 total), one month's loss of ₹3,00,000 puts you ₹60,000 in the hole. The steady wins create overconfidence. Traders increase their size, thinking the strategy "works." Then a 5% gap-down on Monday morning destroys them because they can't even exit — the market has already moved past their stop loss before it opens.

It's the financial equivalent of picking up coins in front of a steamroller.
