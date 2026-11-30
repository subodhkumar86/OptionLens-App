/**
 * Prompt template for "Explain this strategy".
 *
 * Design decisions:
 * 1. Only numbers from the given data are referenced — prevents hallucination.
 * 2. Explicit instruction to not give investment advice.
 * 3. SELL legs are described as "you receive premium" to prevent direction confusion.
 * 4. Output is constrained to a plain-English explanation for a beginner.
 */

export function buildExplainPrompt(context: {
  strategyName: string;
  symbol: string;
  spot: number;
  expiry: string;
  legs: Array<{
    side: 'BUY' | 'SELL';
    type: 'CE' | 'PE';
    strike: number;
    lots: number;
    premium: number;
  }>;
  lotSize: number;
  netPremium: number;
  maxProfit: string;
  maxLoss: string;
  breakevens: number[];
  netDelta: number;
  netTheta: number;
  netVega: number;
}): string {
  const legsDesc = context.legs
    .map((l) => {
      const action = l.side === 'BUY'
        ? `pay ₹${l.premium} premium (you are the buyer)`
        : `receive ₹${l.premium} premium (you are the seller/writer)`;
      const optType = l.type === 'CE' ? 'Call option' : 'Put option';
      return `  - ${l.side} ${l.lots} lot(s) of ${context.symbol} ${l.strike} ${optType}: ${action}`;
    })
    .join('\n');

  const beDesc = context.breakevens.length === 0
    ? 'None in the range shown.'
    : context.breakevens.map((b) => `₹${b.toFixed(2)}`).join(', ');

  return `You are a financial educator explaining an options strategy to a beginner investor. 
Use only the numbers provided below. Do NOT invent any figures, percentages, or probabilities.
Do NOT give investment advice or recommend buying or selling.

Strategy: ${context.strategyName}
Underlying: ${context.symbol} (current price: ₹${context.spot})
Expiry: ${context.expiry}
Lot size: ${context.lotSize}

Legs:
${legsDesc}

Computed results (use these exact numbers):
- Net premium (positive = net debit/cost, negative = net credit/received): ₹${context.netPremium.toFixed(2)} per unit
- Maximum profit: ${context.maxProfit}
- Maximum loss: ${context.maxLoss}
- Breakeven price(s) at expiry: ${beDesc}
- Net delta: ${context.netDelta.toFixed(4)} (how much the position value changes per ₹1 move in ${context.symbol})
- Net theta: ${context.netTheta.toFixed(4)} (daily time decay in ₹ terms)
- Net vega: ${context.netVega.toFixed(4)} (sensitivity to 1% change in implied volatility)

Please explain:
1. What the trader is betting on (direction, range, volatility).
2. The best case scenario and what needs to happen for it.
3. The worst case scenario and what that means in rupee terms.
4. How time passing affects the position (use the theta number above).
5. How a rise or fall in volatility affects the position (use vega above).

Keep it simple, avoid jargon, and use the exact numbers above. Do not give investment advice.`;
}
