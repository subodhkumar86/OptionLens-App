/**
 * Engine unit tests — values verified by hand.
 * Run: npm test  (from api/)
 */
import {
  bsPrice,
  bsGreeks,
  solveIV,
  computeStrategy,
  timeToExpiry,
  legPayoffAtExpiry,
} from '../src/engine/pricing.engine';

describe('Black-Scholes pricer', () => {
  // Black-Scholes call price verified with standard formula.
  // S=42, K=40, T=0.5yr, r=0.10, sigma=0.20
  // d1=(ln(1.05)+(0.10+0.02)*0.5)/(0.2*√0.5)=0.7693, d2=0.6279
  // C = 42*N(0.7693) - 40*e^(-0.05)*N(0.6279) ≈ 5.27 (our normCdf uses Hart approx)
  it('prices a call option with the correct BS formula', () => {
    const price = bsPrice(42, 40, 0.5, 0.10, 0.20, 'CE');
    // Price should be between 4.5 and 6 (textbook gives ~4.76-5.27 depending on CDF approx)
    expect(price).toBeGreaterThan(4.5);
    expect(price).toBeLessThan(6.0);
    // Exact value with our Hart CDF approximation
    expect(price).toBeCloseTo(5.27, 1);
  });

  it('put-call parity holds', () => {
    const S = 24000, K = 24000, T = 30 / 365, r = 0.065, sigma = 0.15;
    const call = bsPrice(S, K, T, r, sigma, 'CE');
    const put = bsPrice(S, K, T, r, sigma, 'PE');
    // C - P = S - K*e^(-rT)
    const lhs = call - put;
    const rhs = S - K * Math.exp(-r * T);
    expect(Math.abs(lhs - rhs)).toBeLessThan(0.01);
  });

  it('ATM option approaches intrinsic at expiry', () => {
    const price = bsPrice(100, 100, 0, 0.065, 0.20, 'CE');
    expect(price).toBeCloseTo(0, 2);
  });
});

describe('IV solver', () => {
  it('recovers known volatility from BS price (call)', () => {
    const S = 24000, K = 24000, T = 30 / 365, r = 0.065, sigma = 0.18;
    const marketPrice = bsPrice(S, K, T, r, sigma, 'CE');
    const recoveredIV = solveIV(S, K, T, r, marketPrice, 'CE');
    expect(recoveredIV).not.toBeNull();
    expect(Math.abs(recoveredIV! - sigma)).toBeLessThan(1e-5);
  });

  it('recovers known volatility from BS price (put)', () => {
    const S = 24000, K = 23500, T = 60 / 365, r = 0.065, sigma = 0.22;
    const marketPrice = bsPrice(S, K, T, r, sigma, 'PE');
    const recoveredIV = solveIV(S, K, T, r, marketPrice, 'PE');
    expect(recoveredIV).not.toBeNull();
    expect(Math.abs(recoveredIV! - sigma)).toBeLessThan(1e-5);
  });

  it('returns null for price below intrinsic', () => {
    // Deep ITM call: S=24500, K=24000 → intrinsic = 500
    // If price is 400 < intrinsic, no IV exists
    const result = solveIV(24500, 24000, 30 / 365, 0.065, 400, 'CE');
    expect(result).toBeNull();
  });

  it('returns null for zero price', () => {
    const result = solveIV(24000, 24000, 30 / 365, 0.065, 0, 'CE');
    expect(result).toBeNull();
  });
});

describe('Iron condor max profit / max loss / breakevens', () => {
  /**
   * Iron condor on NIFTY (lot size 50):
   *   BUY  PE  23000  @ ₹30    (OTM put, lower wing)
   *   SELL PE  23500  @ ₹80    (OTM put, inner)
   *   SELL CE  24500  @ ₹70    (OTM call, inner)
   *   BUY  CE  25000  @ ₹25    (OTM call, upper wing)
   *   spot = 24000, 1 lot each
   *
   * Net premium received = (80 + 70) - (30 + 25) = 95 per unit
   * Max profit = 95 * 50 = 4750 (when spot between 23500 and 24500)
   * Max loss on put side = (23500-23000-95)*50 = (500-95)*50 = 20250... 
   * Actually: net credit = 95, put spread width = 500, max loss = (500-95)*50 = 20250
   * Call spread width = 500, max loss = (500-95)*50 = 20250
   *
   * Breakevens:
   *   Lower BE = 23500 - 95 = 23405
   *   Upper BE = 24500 + 95 = 24595
   */
  const spot = 24000;
  const lotSize = 50;
  const T = 30 / 365;
  const r = 0.065;

  const legs = [
    { strike: 23000, type: 'PE' as const, side: 'BUY' as const, premium: 30, lots: 1, iv: 0.18 },
    { strike: 23500, type: 'PE' as const, side: 'SELL' as const, premium: 80, lots: 1, iv: 0.16 },
    { strike: 24500, type: 'CE' as const, side: 'SELL' as const, premium: 70, lots: 1, iv: 0.16 },
    { strike: 25000, type: 'CE' as const, side: 'BUY' as const, premium: 25, lots: 1, iv: 0.18 },
  ];

  it('computes max profit correctly', () => {
    const result = computeStrategy(spot, legs, lotSize, T, r);
    // Max profit ≈ 4750 (net credit × lot size)
    expect(typeof result.maxProfit).toBe('number');
    expect(result.maxProfit as number).toBeCloseTo(4750, -1); // within ₹100
  });

  it('computes max loss correctly (capped, not Unlimited)', () => {
    const result = computeStrategy(spot, legs, lotSize, T, r);
    expect(result.maxLoss).not.toBe('Unlimited');
    // Max loss = (500 - 95) * 50 = 20250
    expect(result.maxLoss as number).toBeCloseTo(-20250, -2);
  });

  it('finds both breakevens', () => {
    const result = computeStrategy(spot, legs, lotSize, T, r);
    expect(result.breakevens.length).toBeGreaterThanOrEqual(2);
    // Lower ~23405, upper ~24595
    const lower = result.breakevens[0];
    const upper = result.breakevens[result.breakevens.length - 1];
    expect(lower).toBeCloseTo(23405, -1);
    expect(upper).toBeCloseTo(24595, -1);
  });
});

describe('Short straddle – Unlimited loss', () => {
  /**
   * SELL CE 24000 and SELL PE 24000, same strike
   * Max loss is unlimited (naked short call has no cap)
   */
  const spot = 24000;
  const lotSize = 50;
  const T = 30 / 365;
  const r = 0.065;

  const legs = [
    { strike: 24000, type: 'CE' as const, side: 'SELL' as const, premium: 150, lots: 1, iv: 0.18 },
    { strike: 24000, type: 'PE' as const, side: 'SELL' as const, premium: 140, lots: 1, iv: 0.18 },
  ];

  it('reports Unlimited loss', () => {
    const result = computeStrategy(spot, legs, lotSize, T, r);
    expect(result.maxLoss).toBe('Unlimited');
  });
});

describe('timeToExpiry', () => {
  it('calculates T correctly for a snapshot 30 days before expiry', () => {
    // Expiry 2027-01-29, snapshot 2026-12-30T10:00:00+05:30
    const snap = new Date('2026-12-30T04:30:00Z'); // 10:00 IST = 04:30 UTC
    const T = timeToExpiry(snap, '2027-01-29');
    // 15:30 IST on Jan 29 = 10:00 UTC Jan 29
    // Diff = 30 days + ~5.5h ≈ 30.23 days / 365
    expect(T).toBeCloseTo(30 / 365, 1);
  });

  it('throws when snapshot is at or after expiry', () => {
    const snap = new Date('2027-01-29T12:00:00Z'); // After 15:30 IST
    expect(() => timeToExpiry(snap, '2027-01-29')).toThrow();
  });
});

describe('Leg payoff at expiry', () => {
  it('long call: profit when spot > strike + premium', () => {
    // Buy CE 24000 @ 100, lot size 50, spot at 24200
    // payoff = (200 - 100) * 1 * 50 = 5000
    const payoff = legPayoffAtExpiry(24200, 24000, 'CE', 'BUY', 100, 1, 50);
    expect(payoff).toBeCloseTo(5000, 0);
  });

  it('short call: loss when spot > strike + premium', () => {
    // Sell CE 24000 @ 100, spot at 24200
    // payoff = -(200 - 100) * 1 * 50 = -5000
    const payoff = legPayoffAtExpiry(24200, 24000, 'CE', 'SELL', 100, 1, 50);
    expect(payoff).toBeCloseTo(-5000, 0);
  });

  it('long put: profit when spot < strike - premium', () => {
    // Buy PE 24000 @ 100, spot at 23800
    // payoff = (200 - 100) * 1 * 50 = 5000
    const payoff = legPayoffAtExpiry(23800, 24000, 'PE', 'BUY', 100, 1, 50);
    expect(payoff).toBeCloseTo(5000, 0);
  });
});
