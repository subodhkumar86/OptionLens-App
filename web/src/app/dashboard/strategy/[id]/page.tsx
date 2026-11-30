'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getStrategyResults, explainStrategy, getToken, deleteStrategy } from '@/lib/api';
import PayoffChart from '@/components/PayoffChart';

interface LegGreek {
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

interface StrategyResult {
  strategy: { id: string; name: string; legs: Array<{ side: string; optionType: string; strike: number; lots: number; premium: number }> };
  chain: { spot: number; lotSize: number; expiry: string; snapshotTime: string };
  T: number;
  payoffCurve: Array<{ spot: number; payoff: number }>;
  todayCurve: Array<{ spot: number; payoff: number }>;
  maxProfit: number | 'Unlimited';
  maxLoss: number | 'Unlimited';
  breakevens: number[];
  netGreeks: { delta: number; gamma: number; theta: number; vega: number };
  legs: LegGreek[];
}

export default function StrategyPage() {
  const params = useParams();
  const router = useRouter();
  const [result, setResult] = useState<StrategyResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [explanation, setExplanation] = useState('');
  const [explaining, setExplaining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    getStrategyResults(params.id as string)
      .then(setResult)
      .catch(() => setError('Failed to load strategy results'))
      .finally(() => setLoading(false));
  }, [params.id, router]);

  const handleExplain = async () => {
    if (!result) return;
    setExplaining(true);
    try {
      const netPremium = result.strategy.legs.reduce(
        (sum, l) => sum + (l.side === 'BUY' ? 1 : -1) * l.premium * l.lots,
        0,
      );
      const resp = await explainStrategy({
        strategyName: result.strategy.name,
        symbol: 'NIFTY',
        spot: result.chain.spot,
        expiry: result.chain.expiry,
        legs: result.strategy.legs.map((l) => ({
          side: l.side as 'BUY' | 'SELL',
          optionType: l.optionType as 'CE' | 'PE',
          strike: l.strike,
          lots: l.lots,
          premium: l.premium,
        })),
        lotSize: result.chain.lotSize,
        netPremium,
        maxProfit: typeof result.maxProfit === 'number' ? `₹${result.maxProfit.toLocaleString()}` : 'Unlimited',
        maxLoss: typeof result.maxLoss === 'number' ? `₹${result.maxLoss.toLocaleString()}` : 'Unlimited',
        breakevens: result.breakevens,
        netDelta: result.netGreeks.delta,
        netTheta: result.netGreeks.theta,
        netVega: result.netGreeks.vega,
      });
      setExplanation(typeof resp === 'string' ? resp : JSON.stringify(resp));
    } catch {
      setExplanation('Failed to generate explanation. Check API key configuration.');
    } finally {
      setExplaining(false);
    }
  };

  const handleDelete = async () => {
    if (!result || !confirm('Delete this strategy?')) return;
    try {
      await deleteStrategy(result.strategy.id);
      router.push('/dashboard');
    } catch { /* ignore */ }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" />
          <div className="text-gray-400 text-sm">Computing payoff &amp; Greeks...</div>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="text-red-400">{error || 'Strategy not found'}</div>
      </div>
    );
  }

  const formatPnl = (v: number | 'Unlimited') => {
    if (v === 'Unlimited') return 'Unlimited';
    return `₹${Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800/80 bg-gray-950/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-sm text-gray-400 hover:text-white transition-colors">
              ← Dashboard
            </Link>
            <h1 className="text-lg font-bold text-white">{result.strategy.name}</h1>
          </div>
          <button
            onClick={handleDelete}
            className="px-3 py-1.5 text-xs font-medium text-rose-400 hover:text-rose-300 border border-rose-500/20 hover:border-rose-500/40 rounded-lg transition-colors"
          >
            Delete Strategy
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-900/70 border border-gray-800 border-t-2 border-t-emerald-500 rounded-2xl p-5">
            <div className="text-xs font-medium uppercase tracking-wider text-gray-500">Max Profit</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">{formatPnl(result.maxProfit)}</div>
          </div>
          <div className="bg-gray-900/70 border border-gray-800 border-t-2 border-t-rose-500 rounded-2xl p-5">
            <div className="text-xs font-medium uppercase tracking-wider text-gray-500">Max Loss</div>
            <div className="text-2xl font-bold text-rose-400 mt-1">{formatPnl(result.maxLoss)}</div>
          </div>
          <div className="bg-gray-900/70 border border-gray-800 border-t-2 border-t-amber-500 rounded-2xl p-5">
            <div className="text-xs font-medium uppercase tracking-wider text-gray-500">Breakeven(s)</div>
            <div className="text-xl font-bold text-amber-400 mt-1">
              {result.breakevens.length === 0 ? '—' : result.breakevens.map((b) => `₹${b.toFixed(0)}`).join(', ')}
            </div>
          </div>
          <div className="bg-gray-900/70 border border-gray-800 border-t-2 border-t-blue-500 rounded-2xl p-5">
            <div className="text-xs font-medium uppercase tracking-wider text-gray-500">Days to Expiry</div>
            <div className="text-2xl font-bold text-blue-400 mt-1">{Math.round(result.T * 365)}d</div>
          </div>
        </div>

        {/* Payoff Chart */}
        <PayoffChart
          payoffCurve={result.payoffCurve}
          todayCurve={result.todayCurve}
          breakevens={result.breakevens}
          spot={result.chain.spot}
        />

        {/* Net Greeks */}
        <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-4">Net Portfolio Greeks</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Delta (Δ)', value: result.netGreeks.delta, desc: 'per ₹1 spot move' },
              { label: 'Gamma (Γ)', value: result.netGreeks.gamma, desc: 'delta sensitivity' },
              { label: 'Theta (Θ)', value: result.netGreeks.theta, desc: 'daily time decay' },
              { label: 'Vega (ν)', value: result.netGreeks.vega, desc: 'per 1% IV change' },
            ].map((g) => (
              <div key={g.label} className="bg-gray-950/60 border border-gray-800/80 rounded-xl p-4 text-center">
                <div className="text-xs font-medium uppercase tracking-wider text-gray-400">{g.label}</div>
                <div className={`text-2xl font-bold font-mono mt-1.5 ${g.value >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {g.value.toFixed(4)}
                </div>
                <div className="text-xs text-gray-500 mt-1">{g.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Legs Table */}
        <div className="bg-gray-900/80 border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="px-6 py-4 border-b border-gray-800">
            <h3 className="text-lg font-bold text-white">Strategy Legs &amp; Greeks</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-950/60 border-b border-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-400">Side</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-400">Type</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">Strike</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">Lots</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">Premium</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">IV%</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">Delta</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">Gamma</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">Theta</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-400">Vega</th>
                </tr>
              </thead>
              <tbody>
                {result.legs.map((leg, i) => (
                  <tr key={i} className="border-t border-gray-800/70 hover:bg-gray-800/30">
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-bold ${
                          leg.side === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400'
                        }`}
                      >
                        {leg.side}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-200">{leg.type}</td>
                    <td className="px-4 py-3 text-right font-semibold text-white">{leg.strike}</td>
                    <td className="px-4 py-3 text-right text-gray-300">{leg.lots}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-200">₹{leg.premium.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono text-blue-300">
                      {leg.iv ? (leg.iv * 100).toFixed(1) + '%' : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{leg.delta.toFixed(4)}</td>
                    <td className="px-4 py-3 text-right font-mono">{leg.gamma.toFixed(4)}</td>
                    <td className="px-4 py-3 text-right font-mono">{leg.theta.toFixed(4)}</td>
                    <td className="px-4 py-3 text-right font-mono">{leg.vega.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Explain button */}
        <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-lg font-bold text-white">AI Strategy Explainer</h3>
              <p className="text-xs text-gray-400">Plain-English summary of risk, time decay, and volatility</p>
            </div>
            <button
              onClick={handleExplain}
              disabled={explaining}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-all shadow-lg shadow-indigo-600/20"
            >
              {explaining ? 'Generating...' : 'Explain This Strategy'}
            </button>
          </div>
          {explanation && (
            <div className="bg-gray-950/70 border border-gray-800 rounded-xl p-5 text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">
              {explanation}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
