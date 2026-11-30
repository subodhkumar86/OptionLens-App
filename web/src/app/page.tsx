'use client';

import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-gray-950 via-gray-900 to-indigo-950">
      <div className="text-center max-w-2xl px-6">
        <h1 className="text-6xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent mb-4">
          OptionLens
        </h1>
        <p className="text-xl text-gray-400 mb-2">
          Options Strategy Analyser
        </p>
        <p className="text-gray-500 mb-10 max-w-lg mx-auto">
          Upload an option chain, build multi-leg strategies, and instantly see payoff diagrams, 
          Greeks, breakevens, and AI-powered explanations.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            href="/login"
            className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
          >
            Log In
          </Link>
          <Link
            href="/register"
            className="px-8 py-3 border border-gray-600 hover:border-gray-400 text-gray-300 font-semibold rounded-lg transition-colors"
          >
            Sign Up
          </Link>
        </div>
      </div>
    </div>
  );
}
