/**
 * Black-Scholes engine for European options.
 * Pure TypeScript module – no DB or HTTP code inside.
 *
 * All maths references:
 *   - Hull, "Options, Futures, and Other Derivatives", 10th ed.
 *   - Black & Scholes (1973), "The Pricing of Options and Corporate Liabilities"
 */

// ---------------------------------------------------------------------------
// Standard normal CDF using Hart's algorithm (accurate to ~1e-7)
// ---------------------------------------------------------------------------
function normCdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y =
    1.0 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp(-absX * absX);
  return 0.5 * (1.0 + sign * y);
}

// Standard normal PDF
function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

// ---------------------------------------------------------------------------
// Black-Scholes price
// S: spot, K: strike, T: time to expiry in years, r: risk-free rate,
// sigma: volatility (as decimal, e.g. 0.20 for 20%), type: 'CE' | 'PE'
// ---------------------------------------------------------------------------
export function bsPrice(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number,
  type: 'CE' | 'PE',
): number {
  if (T <= 0) {
    // At expiry: intrinsic value
    return type === 'CE' ? Math.max(S - K, 0) : Math.max(K - S, 0);
  }
  if (sigma <= 0) {
    return type === 'CE' ? Math.max(S - K, 0) : Math.max(K - S, 0);
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  if (type === 'CE') {
    return S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2);
  } else {
    return K * Math.exp(-r * T) * normCdf(-d2) - S * normCdf(-d1);
  }
}

// ---------------------------------------------------------------------------
// Greeks
// delta: change in option price per ₹1 move in spot
// gamma: change in delta per ₹1 move
// theta: change in price per calendar day (note: negative = time decay)
// vega: change in price per 1 percentage point of IV (i.e. per 0.01 sigma)
// ---------------------------------------------------------------------------
export interface Greeks {
  delta: number;
  gamma: number;
  theta: number; // per calendar day
  vega: number;  // per 1 IV point (0.01)
  iv: number;
}

export function bsGreeks(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number,
  type: 'CE' | 'PE',
): Greeks {
  if (T <= 0 || sigma <= 0) {
    return { delta: 0, gamma: 0, theta: 0, vega: 0, iv: sigma };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const nd1 = normPdf(d1);
  const expRT = Math.exp(-r * T);

  const gamma = nd1 / (S * sigma * sqrtT);
  // vega per 1 IV point = vega_raw / 100
  const vegaRaw = S * sqrtT * nd1; // per unit sigma
  const vega = vegaRaw / 100;      // per 1 IV point (0.01)

  let delta: number;
  let theta: number;

  if (type === 'CE') {
    delta = normCdf(d1);
    // theta in per year, divided by 365 for per calendar day
    theta = (-(S * nd1 * sigma) / (2 * sqrtT) - r * K * expRT * normCdf(d2)) / 365;
  } else {
    delta = normCdf(d1) - 1; // negative for puts
    theta = (-(S * nd1 * sigma) / (2 * sqrtT) + r * K * expRT * normCdf(-d2)) / 365;
  }

  return { delta, gamma, theta, vega, iv: sigma };
}

// ---------------------------------------------------------------------------
// IV solver: Newton-Raphson with bisection fallback
// Recovers sigma such that bsPrice(S,K,T,r,sigma,type) == marketPrice
// ---------------------------------------------------------------------------
export function solveIV(
  S: number,
  K: number,
  T: number,
  r: number,
  marketPrice: number,
  type: 'CE' | 'PE',
): number | null {
  if (T <= 0) return null;

  // Intrinsic check: if market price < intrinsic, IV doesn't exist
  const intrinsic = type === 'CE' ? Math.max(S - K, 0) : Math.max(K - S, 0);
  if (marketPrice < intrinsic - 1e-6) return null;
  if (marketPrice <= 0) return null;

  const MAX_ITER = 100;
  const TOLERANCE = 1e-6;

  // Initial guess using Brenner-Subrahmanyam approximation
  let sigma = Math.sqrt((2 * Math.PI) / T) * (marketPrice / S);
  sigma = Math.max(0.001, Math.min(sigma, 10));

  // Newton-Raphson
  for (let i = 0; i < MAX_ITER; i++) {
    const price = bsPrice(S, K, T, r, sigma, type);
    const diff = price - marketPrice;

    if (Math.abs(diff) < TOLERANCE) return sigma;

    const sqrtT = Math.sqrt(T);
    const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
    const vegaRaw = S * sqrtT * normPdf(d1);

    if (Math.abs(vegaRaw) < 1e-10) break; // vega too small, switch to bisection

    const newSigma = sigma - diff / vegaRaw;
    if (newSigma <= 0) break;
    sigma = newSigma;
  }

  // Bisection fallback
  let lo = 1e-4;
  let hi = 10.0;

  if (bsPrice(S, K, T, r, lo, type) > marketPrice) return null;
  if (bsPrice(S, K, T, r, hi, type) < marketPrice) return null;

  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    const price = bsPrice(S, K, T, r, mid, type);
    if (Math.abs(price - marketPrice) < TOLERANCE) return mid;
    if (price < marketPrice) lo = mid;
    else hi = mid;
  }

  return (lo + hi) / 2;
}

// ---------------------------------------------------------------------------
// Payoff at expiry for a single leg
// side: 'BUY' | 'SELL', sign flips for sold legs
// ---------------------------------------------------------------------------
export function legPayoffAtExpiry(
  spotAtExpiry: number,
  strike: number,
  type: 'CE' | 'PE',
  side: 'BUY' | 'SELL',
  premium: number,
  lots: number,
  lotSize: number,
): number {
  const sign = side === 'BUY' ? 1 : -1;
  const intrinsic = type === 'CE'
    ? Math.max(spotAtExpiry - strike, 0)
    : Math.max(strike - spotAtExpiry, 0);
  // P&L = (intrinsic - premium_paid) * lots * lotSize for buyer
  //      = (premium_received - intrinsic) * lots * lotSize for seller
  return sign * (intrinsic - premium) * lots * lotSize;
}

// ---------------------------------------------------------------------------
// Strategy payoff across a range of spot prices
// Returns array of { spot, payoff } for the chart
// ---------------------------------------------------------------------------
export interface LegInput {
  strike: number;
  type: 'CE' | 'PE';
  side: 'BUY' | 'SELL';
  premium: number;
  lots: number;
  iv: number | null;
}

export interface PayoffPoint {
  spot: number;
  payoff: number;
}

export interface StrategyResult {
  payoffCurve: PayoffPoint[];
  todayCurve: PayoffPoint[];
  maxProfit: number | 'Unlimited';
  maxLoss: number | 'Unlimited';
  breakevens: number[];
  netGreeks: Greeks;
  legs: Array<LegGreeks>;
}

export interface LegGreeks {
  strike: number;
  type: 'CE' | 'PE';
  side: 'BUY' | 'SELL';
  lots: number;
  premium: number;
  iv: number | null;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

/**
 * Calculate the full strategy result.
 *
 * @param spot - current spot price
 * @param legs - array of strategy legs
 * @param lotSize - lot size (e.g., 50 for NIFTY)
 * @param T - time to expiry in years
 * @param r - risk-free rate (e.g., 0.065 for 6.5%)
 */
export function computeStrategy(
  spot: number,
  legs: LegInput[],
  lotSize: number,
  T: number,
  r: number,
): StrategyResult {
  // Build range: from 60% to 140% of spot, 200 points
  const lo = spot * 0.6;
  const hi = spot * 1.4;
  const steps = 400;
  const spotRange: number[] = [];
  for (let i = 0; i <= steps; i++) {
    spotRange.push(lo + (hi - lo) * (i / steps));
  }

  // Per-leg Greeks (net = signed by side, multiplied by lots * lotSize)
  const legGreeks: LegGreeks[] = legs.map((leg) => {
    const sign = leg.side === 'BUY' ? 1 : -1;
    const scale = sign * leg.lots * lotSize;

    if (leg.iv == null || T <= 0) {
      return {
        ...leg,
        iv: leg.iv,
        delta: 0,
        gamma: 0,
        theta: 0,
        vega: 0,
      };
    }

    const g = bsGreeks(spot, leg.strike, T, r, leg.iv, leg.type);
    return {
      ...leg,
      iv: leg.iv,
      delta: g.delta * scale,
      gamma: g.gamma * scale,
      theta: g.theta * scale,
      vega: g.vega * scale,
    };
  });

  // Net Greeks
  const netGreeks: Greeks = legGreeks.reduce(
    (acc, l) => ({
      delta: acc.delta + l.delta,
      gamma: acc.gamma + l.gamma,
      theta: acc.theta + l.theta,
      vega: acc.vega + l.vega,
      iv: 0, // not meaningful at net level
    }),
    { delta: 0, gamma: 0, theta: 0, vega: 0, iv: 0 },
  );

  // Payoff at expiry curve
  const payoffCurve: PayoffPoint[] = spotRange.map((s) => ({
    spot: s,
    payoff: legs.reduce(
      (sum, leg) =>
        sum + legPayoffAtExpiry(s, leg.strike, leg.type, leg.side, leg.premium, leg.lots, lotSize),
      0,
    ),
  }));

  // Today curve: BS value of each leg at current IV, across spot range
  const todayCurve: PayoffPoint[] = spotRange.map((s) => {
    let val = 0;
    for (const leg of legs) {
      if (leg.iv == null || T <= 0) {
        // Fall back to intrinsic
        val += legPayoffAtExpiry(s, leg.strike, leg.type, leg.side, leg.premium, leg.lots, lotSize);
      } else {
        const sign = leg.side === 'BUY' ? 1 : -1;
        const bsVal = bsPrice(s, leg.strike, T, r, leg.iv, leg.type);
        // P&L relative to entry premium
        val += sign * (bsVal - leg.premium) * leg.lots * lotSize;
      }
    }
    return { spot: s, payoff: val };
  });

  // Max profit / max loss from payoff curve
  const payoffs = payoffCurve.map((p) => p.payoff);
  const maxPayoff = Math.max(...payoffs);
  const minPayoff = Math.min(...payoffs);

  // Determine if unlimited based on boundary behavior
  const firstPayoff = payoffs[0];
  const lastPayoff = payoffs[payoffs.length - 1];

  // A naked short call or any strategy where payoff keeps increasing at high spot → Unlimited profit
  // A naked short put or strategy where payoff keeps decreasing → Unlimited loss
  const UNLIMITED_THRESHOLD = 1; // If boundary payoff keeps changing significantly

  let maxProfit: number | 'Unlimited';
  let maxLoss: number | 'Unlimited';

  // Check if the last (high spot) payoff is still increasing → unlimited profit potential upward
  const secondLastPayoff = payoffs[payoffs.length - 2];
  const secondPayoff = payoffs[1];

  const increasingAtTop = lastPayoff > secondLastPayoff + UNLIMITED_THRESHOLD;
  const decreasingAtTop = lastPayoff < secondLastPayoff - UNLIMITED_THRESHOLD;
  const decreasingAtBottom = firstPayoff < secondPayoff - UNLIMITED_THRESHOLD;
  const increasingAtBottom = firstPayoff > secondPayoff + UNLIMITED_THRESHOLD;

  if (increasingAtTop || increasingAtBottom) {
    maxProfit = 'Unlimited';
  } else {
    maxProfit = maxPayoff;
  }

  if (decreasingAtTop || decreasingAtBottom) {
    maxLoss = 'Unlimited';
  } else {
    maxLoss = minPayoff;
  }

  // Breakevens: exact crossings where payoff == 0
  // Use all strike prices and spot boundaries as evaluation points
  const keyPoints = [
    ...legs.map((l) => l.strike),
    spot,
  ].sort((a, b) => a - b);

  const breakevens: number[] = [];
  // Scan between consecutive key payoff curve points for sign changes
  for (let i = 0; i < payoffCurve.length - 1; i++) {
    const p1 = payoffCurve[i];
    const p2 = payoffCurve[i + 1];
    if (Math.sign(p1.payoff) !== Math.sign(p2.payoff) && p1.payoff !== 0 && p2.payoff !== 0) {
      // Linear interpolation for exact breakeven
      const be = p1.spot + (p2.spot - p1.spot) * (-p1.payoff / (p2.payoff - p1.payoff));
      // Avoid duplicates within ₹1
      if (!breakevens.some((b) => Math.abs(b - be) < 1)) {
        breakevens.push(Number(be.toFixed(2)));
      }
    }
  }

  // Also check exact strikes for zero payoff
  for (const s of keyPoints) {
    const pay = legs.reduce(
      (sum, leg) => sum + legPayoffAtExpiry(s, leg.strike, leg.type, leg.side, leg.premium, leg.lots, lotSize),
      0,
    );
    if (Math.abs(pay) < 1 && !breakevens.some((b) => Math.abs(b - s) < 1)) {
      breakevens.push(s);
    }
  }

  breakevens.sort((a, b) => a - b);

  return {
    payoffCurve,
    todayCurve,
    maxProfit,
    maxLoss,
    breakevens,
    netGreeks,
    legs: legGreeks,
  };
}

// ---------------------------------------------------------------------------
// Time to expiry calculation per assignment spec:
// From snapshot time to 15:30 IST on expiry date, in years (calendar days / 365)
// ---------------------------------------------------------------------------
export function timeToExpiry(snapshotTime: Date, expiryDate: string): number {
  // 15:30 IST = 10:00 UTC (IST = UTC+5:30)
  const expiryParts = expiryDate.split('-').map(Number);
  if (expiryParts.length !== 3) throw new Error('Invalid expiry date format, use YYYY-MM-DD');
  const [year, month, day] = expiryParts;
  // 15:30 IST = 10:00 UTC
  const expiryAt1530IST = new Date(Date.UTC(year, month - 1, day, 10, 0, 0));
  const diffMs = expiryAt1530IST.getTime() - snapshotTime.getTime();
  if (diffMs <= 0) throw new Error('Snapshot at or after expiry');
  // Calendar days / 365
  return diffMs / (1000 * 60 * 60 * 24 * 365);
}
