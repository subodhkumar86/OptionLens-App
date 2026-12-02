'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function Home() {
  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    fetch(`${apiUrl}/health`).catch(() => {});
  }, []);
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 relative overflow-hidden flex flex-col">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[420px] rounded-full bg-blue-600/15 blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[350px] rounded-full bg-purple-600/10 blur-[120px]" />
      </div>

      {/* Top Nav */}
      <header className="relative z-10 border-b border-gray-800/60 bg-gray-950/70 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center font-bold text-white text-sm shadow-lg shadow-blue-500/20">
              OL
            </div>
            <span className="text-xl font-bold tracking-tight text-white">OptionLens</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
            >
              Log In
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors shadow-lg shadow-blue-600/20"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-16">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-medium mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            NIFTY &amp; BANKNIFTY • Black-Scholes Pricing Engine
          </div>

          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight text-white mb-6 leading-tight">
            See every{' '}
            <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
              payoff, Greek &amp; risk
            </span>{' '}
            before you trade.
          </h1>

          <p className="text-lg text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            Upload an option chain snapshot, build 1–4 leg strategies with instant presets,
            and analyse exact expiry payoffs, today&apos;s Black-Scholes P&amp;L curve, and AI explanations.
          </p>

          <div className="flex flex-wrap gap-4 justify-center">
            <Link
              href="/register"
              className="px-8 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl transition-all shadow-lg shadow-blue-600/25"
            >
              Start Analysing →
            </Link>
            <Link
              href="/login"
              className="px-8 py-3.5 bg-gray-900 hover:bg-gray-800 border border-gray-700 hover:border-gray-600 text-gray-200 font-semibold rounded-xl transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl w-full mt-16">
          {[
            {
              title: 'Exact Payoff & Breakevens',
              desc: 'Piecewise-linear expiry math computes exact breakevens, max profit, max loss, and Unlimited risk detection.',
              accent: 'from-blue-500/20 to-blue-500/0 border-blue-500/20',
            },
            {
              title: 'IV Solver & Net Greeks',
              desc: 'Newton-Raphson with bisection fallback solves per-leg IV and computes Δ, Γ, Θ, and ν scaled by lot size.',
              accent: 'from-purple-500/20 to-purple-500/0 border-purple-500/20',
            },
            {
              title: 'AI Strategy Explainer',
              desc: 'Plain-English breakdown of market view, worst-case rupee risk, time decay, and volatility exposure.',
              accent: 'from-emerald-500/20 to-emerald-500/0 border-emerald-500/20',
            },
          ].map((f) => (
            <div
              key={f.title}
              className={`bg-gray-900/70 backdrop-blur border ${f.accent} rounded-2xl p-6 text-left hover:border-gray-700 transition-colors`}
            >
              <h3 className="text-base font-semibold text-white mb-2">{f.title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
