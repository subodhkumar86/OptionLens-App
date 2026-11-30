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
    return <div className="min-h-screen flex items-center justify-center bg-gray-950"><div className="animate-pulse text-gray-400 text-xl">Loading chain...</div></div>;
  }

  if (!chain) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-950"><div className="text-red-400">Chain not found</div></div>;
  }

  // Separate calls and puts, sort by strike
  const calls = chain.rows.filter((r) => r.type === 'CE').sort((a, b) => a.strike - b.strike);
  const puts = chain.rows.filter((r) => r.type === 'PE').sort((a, b) => a.strike - b.strike);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-400 hover:text-white">← Dashboard</Link>
          <h1 className="text-xl font-bold">{chain.symbol} Chain — Expiry {chain.expiry}</h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg mb-6">{error}</div>
        )}

        {/* Chain info */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Spot', value: `₹${chain.spot.toLocaleString()}` },
            { label: 'Lot Size', value: chain.lotSize },
            { label: 'Expiry', value: chain.expiry },
            { label: 'Snapshot', value: new Date(chain.snapshotTime).toLocaleString() },
          ].map((item) => (
            <div key={item.label} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
              <div className="text-xs text-gray-500 uppercase">{item.label}</div>
              <div className="text-lg font-semibold text-white">{item.value}</div>
            </div>
          ))}
        </div>

        {/* Option Chain Table */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Calls */}
          <div>
            <h3 className="text-lg font-medium text-green-400 mb-3">📈 Calls (CE)</h3>
            <div className="overflow-auto max-h-96 rounded-lg border border-gray-800">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left text-gray-400">Strike</th>
                    <th className="px-3 py-2 text-right text-gray-400">LTP</th>
                    <th className="px-3 py-2 text-right text-gray-400">Bid</th>
                    <th className="px-3 py-2 text-right text-gray-400">Ask</th>
                    <th className="px-3 py-2 text-right text-gray-400">OI</th>
                    <th className="px-3 py-2 text-right text-gray-400">IV%</th>
                  </tr>
                </thead>
                <tbody>
                  {calls.map((r, i) => (
                    <tr key={i} className={`border-t border-gray-800 ${r.strike <= chain.spot ? 'bg-green-900/10' : ''}`}>
                      <td className="px-3 py-2 font-medium">{r.strike}</td>
                      <td className="px-3 py-2 text-right">₹{r.ltp.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.bid.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.ask.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.oi.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right">{r.iv ? (r.iv * 100).toFixed(1) + '%' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Puts */}
          <div>
            <h3 className="text-lg font-medium text-red-400 mb-3">📉 Puts (PE)</h3>
            <div className="overflow-auto max-h-96 rounded-lg border border-gray-800">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left text-gray-400">Strike</th>
                    <th className="px-3 py-2 text-right text-gray-400">LTP</th>
                    <th className="px-3 py-2 text-right text-gray-400">Bid</th>
                    <th className="px-3 py-2 text-right text-gray-400">Ask</th>
                    <th className="px-3 py-2 text-right text-gray-400">OI</th>
                    <th className="px-3 py-2 text-right text-gray-400">IV%</th>
                  </tr>
                </thead>
                <tbody>
                  {puts.map((r, i) => (
                    <tr key={i} className={`border-t border-gray-800 ${r.strike >= chain.spot ? 'bg-red-900/10' : ''}`}>
                      <td className="px-3 py-2 font-medium">{r.strike}</td>
                      <td className="px-3 py-2 text-right">₹{r.ltp.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.bid.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.ask.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-400">{r.oi.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right">{r.iv ? (r.iv * 100).toFixed(1) + '%' : '—'}</td>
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
