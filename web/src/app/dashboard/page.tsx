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
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <div className="text-gray-400 text-sm">Loading workspace...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="border-b border-gray-800/80 bg-gray-950/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-white text-xs shadow-lg shadow-blue-500/20">
              OL
            </div>
            <span className="text-xl font-bold tracking-tight text-white">OptionLens</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard/upload"
              className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg transition-colors shadow-lg shadow-blue-600/20"
            >
              + Upload Chain
            </Link>
            <button
              onClick={logout}
              className="px-3 py-2 text-sm text-gray-400 hover:text-white border border-gray-800 hover:border-gray-700 rounded-lg transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-10">
        {/* Top Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
            <div className="text-xs font-medium uppercase tracking-wider text-gray-500">Uploaded Chains</div>
            <div className="text-3xl font-bold text-white mt-1">{chains.length}</div>
          </div>
          <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
            <div className="text-xs font-medium uppercase tracking-wider text-gray-500">Saved Strategies</div>
            <div className="text-3xl font-bold text-white mt-1">{strategies.length}</div>
          </div>
          <div className="bg-gray-900/70 border border-gray-800 rounded-2xl p-5">
            <div className="text-xs font-medium uppercase tracking-wider text-gray-500">Latest Spot</div>
            <div className="text-3xl font-bold text-blue-400 mt-1">
              {chains[0] ? `₹${chains[0].spot.toLocaleString()}` : '—'}
            </div>
          </div>
        </div>

        {/* Chains */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Option Chain Snapshots</h2>
            <Link href="/dashboard/upload" className="text-sm text-blue-400 hover:text-blue-300">
              Upload new CSV →
            </Link>
          </div>
          {chains.length === 0 ? (
            <div className="bg-gray-900/50 border border-dashed border-gray-800 rounded-2xl p-10 text-center">
              <p className="text-gray-400 mb-4">No option chains uploaded yet.</p>
              <Link
                href="/dashboard/upload"
                className="inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-xl transition-colors"
              >
                Upload sample_chain.csv
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {chains.map((c) => (
                <Link
                  key={c._id}
                  href={`/dashboard/chain/${c._id}`}
                  className="group bg-gray-900/70 border border-gray-800 hover:border-blue-500/60 rounded-2xl p-5 transition-all hover:bg-gray-900"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-1 rounded-md bg-blue-500/15 text-blue-400 text-xs font-bold tracking-wide">
                        {c.symbol}
                      </span>
                      <span className="text-xs text-gray-500">Exp {c.expiry}</span>
                    </div>
                    <span className="text-xs text-gray-500 group-hover:text-blue-400 transition-colors">
                      Build →
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-gray-950/60 rounded-xl p-3 border border-gray-800/60">
                      <div className="text-xs text-gray-500">Spot</div>
                      <div className="font-semibold text-white">₹{c.spot.toLocaleString()}</div>
                    </div>
                    <div className="bg-gray-950/60 rounded-xl p-3 border border-gray-800/60">
                      <div className="text-xs text-gray-500">Lot Size</div>
                      <div className="font-semibold text-white">{c.lotSize}</div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Strategies */}
        <section>
          <h2 className="text-lg font-semibold text-white mb-4">Saved Strategies</h2>
          {strategies.length === 0 ? (
            <div className="bg-gray-900/50 border border-dashed border-gray-800 rounded-2xl p-10 text-center text-gray-500">
              No strategies saved yet. Open an uploaded chain above to build a strategy.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {strategies.map((s) => (
                <Link
                  key={s.id}
                  href={`/dashboard/strategy/${s.id}`}
                  className="group bg-gray-900/70 border border-gray-800 hover:border-purple-500/60 rounded-2xl p-5 transition-all hover:bg-gray-900"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-base font-semibold text-white group-hover:text-purple-300 transition-colors">
                      {s.name}
                    </span>
                    <span className="text-xs text-gray-500">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {s.legs.map((l, idx) => (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                          l.side === 'BUY'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/20'
                        }`}
                      >
                        {l.side} {l.strike} {l.optionType}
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
