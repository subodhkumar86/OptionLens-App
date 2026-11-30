'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getChain, createStrategy, getToken } from '@/lib/api';
import StrategyBuilder from '@/components/StrategyBuilder';

interface ChainRow {
  strike: number;
  type: 'CE' | 'PE';
  ltp: number;
  bid: number;
  ask: number;
  oi: number;
  iv: number | null;
}

interface ChainData {
  _id: string;
  symbol: string;
  expiry: string;
  spot: number;
  lotSize: number;
  snapshotTime: string;
  rows: ChainRow[];
}

export default function ChainPage() {
  const params = useParams();
  const router = useRouter();
  const [chain, setChain] = useState<ChainData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    getChain(params.id as string)
      .then(setChain)
      .catch(() => setError('Failed to load chain'))
      .finally(() => setLoading(false));
  }, [params.id, router]);

  const handleSave = async (name: string, legs: Array<{ side: 'BUY' | 'SELL'; optionType: 'CE' | 'PE'; strike: number; lots: number; premium: number }>) => {
    if (!chain) return;
    setSaving(true);
    setError('');
    try {
      const result = await createStrategy({ name, chainId: chain._id, legs });
      router.push(`/dashboard/strategy/${result.strategy.id}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to save strategy';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <div className="text-gray-400 text-sm">Loading option chain...</div>
        </div>
      </div>
    );
  }

  if (!chain) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="text-red-400">Chain not found</div>
      </div>
    );
  }

  const calls = chain.rows.filter((r) => r.type === 'CE').sort((a, b) => a.strike - b.strike);
  const puts = chain.rows.filter((r) => r.type === 'PE').sort((a, b) => a.strike - b.strike);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800/80 bg-gray-950/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-sm text-gray-400 hover:text-white transition-colors">
              ← Dashboard
            </Link>
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-md bg-blue-500/15 text-blue-400 text-xs font-bold">
                {chain.symbol}
              </span>
              <h1 className="text-lg font-bold text-white">Expiry {chain.expiry}</h1>
            </div>
          </div>
          <span className="text-xs text-gray-500">{chain.rows.length} contracts</span>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {error && (
          <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        {/* Chain info */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Spot Price', value: `₹${chain.spot.toLocaleString()}`, accent: 'text-blue-400' },
            { label: 'Lot Size', value: chain.lotSize, accent: 'text-white' },
            { label: 'Expiry Date', value: chain.expiry, accent: 'text-white' },
            { label: 'Snapshot Time', value: new Date(chain.snapshotTime).toLocaleString(), accent: 'text-gray-200 text-sm' },
          ].map((item) => (
            <div key={item.label} className="bg-gray-900/70 border border-gray-800 rounded-2xl p-4">
              <div className="text-xs font-medium uppercase tracking-wider text-gray-500">{item.label}</div>
              <div className={`text-lg font-bold mt-1 ${item.accent}`}>{item.value}</div>
            </div>
          ))}
        </div>

        {/* Option Chain Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Calls */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between bg-gray-900/90">
              <h3 className="text-sm font-semibold text-emerald-400 uppercase tracking-wider">Calls (CE)</h3>
              <span className="text-xs text-gray-500">ITM shaded green</span>
            </div>
            <div className="overflow-auto max-h-96">
              <table className="w-full text-sm">
                <thead className="bg-gray-900/95 sticky top-0 border-b border-gray-800">
                  <tr>
                    <th className="px-3 py-2.5 text-left text-xs font-medium text-gray-400">Strike</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">LTP</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">Bid</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">Ask</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">OI</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">IV%</th>
                  </tr>
                </thead>
                <tbody>
                  {calls.map((r, i) => (
                    <tr key={i} className={`border-t border-gray-800/60 hover:bg-gray-800/40 ${r.strike <= chain.spot ? 'bg-emerald-500/5' : ''}`}>
                      <td className="px-3 py-2 font-semibold text-white">{r.strike}</td>
                      <td className="px-3 py-2 text-right font-medium text-emerald-300">₹{r.ltp.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.bid.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.ask.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.oi.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right text-gray-300">{r.iv ? (r.iv * 100).toFixed(1) + '%' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Puts */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between bg-gray-900/90">
              <h3 className="text-sm font-semibold text-rose-400 uppercase tracking-wider">Puts (PE)</h3>
              <span className="text-xs text-gray-500">ITM shaded red</span>
            </div>
            <div className="overflow-auto max-h-96">
              <table className="w-full text-sm">
                <thead className="bg-gray-900/95 sticky top-0 border-b border-gray-800">
                  <tr>
                    <th className="px-3 py-2.5 text-left text-xs font-medium text-gray-400">Strike</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">LTP</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">Bid</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">Ask</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">OI</th>
                    <th className="px-3 py-2.5 text-right text-xs font-medium text-gray-400">IV%</th>
                  </tr>
                </thead>
                <tbody>
                  {puts.map((r, i) => (
                    <tr key={i} className={`border-t border-gray-800/60 hover:bg-gray-800/40 ${r.strike >= chain.spot ? 'bg-rose-500/5' : ''}`}>
                      <td className="px-3 py-2 font-semibold text-white">{r.strike}</td>
                      <td className="px-3 py-2 text-right font-medium text-rose-300">₹{r.ltp.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.bid.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.ask.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.oi.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right text-gray-300">{r.iv ? (r.iv * 100).toFixed(1) + '%' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Strategy Builder */}
        <StrategyBuilder chain={chain} onSave={handleSave} saving={saving} />
      </main>
    </div>
  );
}
