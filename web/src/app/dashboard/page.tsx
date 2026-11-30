'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getChains, getStrategies, logout, getToken } from '@/lib/api';

interface Chain {
  _id: string;
  symbol: string;
  expiry: string;
  spot: number;
  lotSize: number;
  createdAt: string;
}

interface Strategy {
  id: string;
  name: string;
  chainId: string;
  createdAt: string;
  legs: Array<{ side: string; optionType: string; strike: number; lots: number; premium: number }>;
}

export default function DashboardPage() {
  const router = useRouter();
  const [chains, setChains] = useState<Chain[]>([]);
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    Promise.all([getChains(), getStrategies()])
      .then(([c, s]) => { setChains(c); setStrategies(s); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-pulse text-gray-400 text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/dashboard" className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            OptionLens
          </Link>
          <button onClick={logout} className="text-gray-400 hover:text-white transition-colors">
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Upload section */}
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl font-semibold text-white">Dashboard</h2>
          <Link
            href="/dashboard/upload"
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
          >
            + Upload Chain
          </Link>
        </div>

        {/* Chains */}
        <section className="mb-10">
          <h3 className="text-lg font-medium text-gray-300 mb-4">📊 Uploaded Chains</h3>
          {chains.length === 0 ? (
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-8 text-center text-gray-500">
              No chains uploaded yet. Upload a CSV to get started.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {chains.map((c) => (
                <Link
                  key={c._id}
                  href={`/dashboard/chain/${c._id}`}
                  className="bg-gray-900 border border-gray-800 hover:border-blue-600 rounded-lg p-5 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-lg font-semibold text-white">{c.symbol}</span>
                    <span className="text-sm text-gray-500">{new Date(c.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="text-sm text-gray-400 space-y-1">
                    <p>Expiry: {c.expiry}</p>
                    <p>Spot: ₹{c.spot.toLocaleString()}</p>
                    <p>Lot Size: {c.lotSize}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Strategies */}
        <section>
          <h3 className="text-lg font-medium text-gray-300 mb-4">🎯 Saved Strategies</h3>
          {strategies.length === 0 ? (
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-8 text-center text-gray-500">
              No strategies yet. Upload a chain and build one.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {strategies.map((s) => (
                <Link
                  key={s.id}
                  href={`/dashboard/strategy/${s.id}`}
                  className="bg-gray-900 border border-gray-800 hover:border-purple-600 rounded-lg p-5 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-lg font-semibold text-white">{s.name}</span>
                    <span className="text-sm text-gray-500">{new Date(s.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="text-sm text-gray-400">
                    {s.legs.map((l, i) => (
                      <span key={i} className={`inline-block mr-2 mb-1 px-2 py-0.5 rounded text-xs ${l.side === 'BUY' ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}>
                        {l.side} {l.strike} {l.optionType} ×{l.lots}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
