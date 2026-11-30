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
        0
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
    return <div className="min-h-screen flex items-center justify-center bg-gray-950"><div className="animate-pulse text-gray-400 text-xl">Computing strategy...</div></div>;
  }

  if (!result) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-950"><div className="text-red-400">{error || 'Strategy not found'}</div></div>;
  }

  const formatPnl = (v: number | 'Unlimited') => {
    if (v === 'Unlimited') return 'Unlimited';
    return `₹${Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-gray-400 hover:text-white">← Dashboard</Link>
            <h1 className="text-xl font-bold">{result.strategy.name}</h1>
          </div>
          <button onClick={handleDelete} className="text-red-400 hover:text-red-300 text-sm">Delete</button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-500 uppercase">Max Profit</div>
            <div className={`text-xl font-bold ${result.maxProfit === 'Unlimited' ? 'text-green-400' : 'text-green-400'}`}>
              {formatPnl(result.maxProfit)}
            </div>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-500 uppercase">Max Loss</div>
            <div className={`text-xl font-bold ${result.maxLoss === 'Unlimited' ? 'text-red-400' : 'text-red-400'}`}>
              {formatPnl(result.maxLoss)}
            </div>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-500 uppercase">Breakeven(s)</div>
            <div className="text-xl font-bold text-yellow-400">
              {result.breakevens.length === 0 ? '—' : result.breakevens.map((b) => `₹${b}`).join(', ')}
            </div>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="text-xs text-gray-500 uppercase">Days to Expiry</div>
            <div className="text-xl font-bold text-blue-400">{Math.round(result.T * 365)}d</div>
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
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">🧮 Net Greeks</h3>
          <div className="grid grid-cols-4 gap-6">
            {[
              { label: 'Delta (Δ)', value: result.netGreeks.delta, desc: 'per ₹1 spot move' },
              { label: 'Gamma (Γ)', value: result.netGreeks.gamma, desc: 'delta change' },
              { label: 'Theta (Θ)', value: result.netGreeks.theta, desc: 'per day' },
              { label: 'Vega (ν)', value: result.netGreeks.vega, desc: 'per 1% IV' },
            ].map((g) => (
              <div key={g.label} className="text-center">
                <div className="text-sm text-gray-400">{g.label}</div>
                <div className={`text-2xl font-bold ${g.value >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {g.value.toFixed(4)}
                </div>
                <div className="text-xs text-gray-500">{g.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Legs Table */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">📋 Legs</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="px-4 py-2 text-left text-gray-400">Side</th>
                  <th className="px-4 py-2 text-left text-gray-400">Type</th>
                  <th className="px-4 py-2 text-right text-gray-400">Strike</th>
                  <th className="px-4 py-2 text-right text-gray-400">Lots</th>
                  <th className="px-4 py-2 text-right text-gray-400">Premium</th>
                  <th className="px-4 py-2 text-right text-gray-400">IV%</th>
                  <th className="px-4 py-2 text-right text-gray-400">Delta</th>
                  <th className="px-4 py-2 text-right text-gray-400">Gamma</th>
                  <th className="px-4 py-2 text-right text-gray-400">Theta</th>
                  <th className="px-4 py-2 text-right text-gray-400">Vega</th>
                </tr>
              </thead>
              <tbody>
                {result.legs.map((leg, i) => (
                  <tr key={i} className="border-t border-gray-800">
                    <td className={`px-4 py-3 font-medium ${leg.side === 'BUY' ? 'text-green-400' : 'text-red-400'}`}>{leg.side}</td>
                    <td className="px-4 py-3">{leg.type}</td>
                    <td className="px-4 py-3 text-right">{leg.strike}</td>
                    <td className="px-4 py-3 text-right">{leg.lots}</td>
                    <td className="px-4 py-3 text-right">₹{leg.premium.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">{leg.iv ? (leg.iv * 100).toFixed(1) + '%' : '—'}</td>
                    <td className="px-4 py-3 text-right">{leg.delta.toFixed(4)}</td>
                    <td className="px-4 py-3 text-right">{leg.gamma.toFixed(4)}</td>
                    <td className="px-4 py-3 text-right">{leg.theta.toFixed(4)}</td>
                    <td className="px-4 py-3 text-right">{leg.vega.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Explain button */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">🤖 Explain this Strategy</h3>
            <button
              onClick={handleExplain}
              disabled={explaining}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-800 text-white font-medium rounded-lg transition-colors"
            >
              {explaining ? 'Generating...' : 'Explain'}
            </button>
          </div>
          {explanation && (
            <div className="bg-gray-800 rounded-lg p-5 text-gray-300 leading-relaxed whitespace-pre-wrap">
              {explanation}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
