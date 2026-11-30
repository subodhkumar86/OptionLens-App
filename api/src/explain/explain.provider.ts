import { Injectable } from '@nestjs/common';
import { buildExplainPrompt } from './explain.prompt';

export interface ExplainContext {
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
}

export interface ExplainProvider {
  explain(context: ExplainContext): Promise<string>;
}

// ----- Mock provider (always available, no API key needed) -----
@Injectable()
export class MockExplainProvider implements ExplainProvider {
  async explain(context: ExplainContext): Promise<string> {
    const beText =
      context.breakevens.length === 0
        ? 'No breakeven in the shown range.'
        : `The strategy breaks even at: ${context.breakevens.map((b) => `₹${b.toFixed(2)}`).join(' and ')}.`;

    return `**${context.strategyName} on ${context.symbol}**

This is a mock explanation (set OPENAI_API_KEY or GEMINI_API_KEY to get a real AI explanation).

**What the trader is betting on:**
The strategy involves ${context.legs.length} leg(s) on ${context.symbol} (currently ₹${context.spot}) expiring on ${context.expiry}.

**Best case:** Maximum profit is **${context.maxProfit}**.

**Worst case:** Maximum loss is **${context.maxLoss}**. 

**Breakevens:** ${beText}

**Time effect (theta = ₹${context.netTheta.toFixed(2)}/day):** 
${context.netTheta < 0
        ? `Time passing hurts this position by ₹${Math.abs(context.netTheta).toFixed(2)} per day.`
        : `Time passing helps this position by ₹${context.netTheta.toFixed(2)} per day.`}

**Volatility effect (vega = ₹${context.netVega.toFixed(2)} per 1% IV move):**
${context.netVega > 0
        ? `A rise in implied volatility benefits this position.`
        : `A rise in implied volatility hurts this position.`}

*This is an educational explanation only. Not investment advice.*`;
  }
}

// ----- OpenAI provider -----
@Injectable()
export class OpenAIExplainProvider implements ExplainProvider {
  async explain(context: ExplainContext): Promise<string> {
    const { OpenAI } = await import('openai');
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const prompt = buildExplainPrompt(context);

    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 600,
      temperature: 0.3,
    });

    return completion.choices[0]?.message?.content ?? 'Could not generate explanation.';
  }
}
