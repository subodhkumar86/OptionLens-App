'use client';

import { useState } from 'react';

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
  rows: ChainRow[];
}

interface Leg {
  side: 'BUY' | 'SELL';
  optionType: 'CE' | 'PE';
  strike: number;
  lots: number;
  premium: number;
}

interface Props {
  chain: ChainData;
  onSave: (name: string, legs: Leg[]) => void;
  saving: boolean;
}

const PRESETS = {
  longStraddle: { name: 'Long Straddle', legs: (atm: number) => [
    { side: 'BUY' as const, optionType: 'CE' as const, strike: atm, lots: 1, premium: 0 },
    { side: 'BUY' as const, optionType: 'PE' as const, strike: atm, lots: 1, premium: 0 },
  ]},
  bullCallSpread: { name: 'Bull Call Spread', legs: (atm: number) => [
    { side: 'BUY' as const, optionType: 'CE' as const, strike: atm, lots: 1, premium: 0 },
    { side: 'SELL' as const, optionType: 'CE' as const, strike: atm + 500, lots: 1, premium: 0 },
  ]},
  ironCondor: { name: 'Iron Condor', legs: (atm: number) => [
    { side: 'BUY' as const, optionType: 'PE' as const, strike: atm - 1000, lots: 1, premium: 0 },
    { side: 'SELL' as const, optionType: 'PE' as const, strike: atm - 500, lots: 1, premium: 0 },
    { side: 'SELL' as const, optionType: 'CE' as const, strike: atm + 500, lots: 1, premium: 0 },
    { side: 'BUY' as const, optionType: 'CE' as const, strike: atm + 1000, lots: 1, premium: 0 },
  ]},
};

export default function StrategyBuilder({ chain, onSave, saving }: Props) {
  const strikes = [...new Set(chain.rows.map((r) => r.strike))].sort((a, b) => a - b);
  const atm = strikes.reduce((prev, curr) => Math.abs(curr - chain.spot) < Math.abs(prev - chain.spot) ? curr : prev, strikes[0]);

  const [name, setName] = useState('');
  const [legs, setLegs] = useState<Leg[]>([{ side: 'BUY', optionType: 'CE', strike: atm, lots: 1, premium: 0 }]);

  // Auto-fill premium from chain
  const fillPremium = (legIndex: number, newLeg: Leg) => {
    const row = chain.rows.find((r) => r.strike === newLeg.strike && r.type === newLeg.optionType);
    if (row) newLeg.premium = row.ltp;
    const updated = [...legs];
    updated[legIndex] = newLeg;
    setLegs(updated);
  };

  const addLeg = () => {
    if (legs.length >= 4) return;
    const newLeg: Leg = { side: 'BUY', optionType: 'CE', strike: atm, lots: 1, premium: 0 };
    const row = chain.rows.find((r) => r.strike === atm && r.type === 'CE');
    if (row) newLeg.premium = row.ltp;
    setLegs([...legs, newLeg]);
  };

  const removeLeg = (i: number) => setLegs(legs.filter((_, idx) => idx !== i));

  const applyPreset = (key: keyof typeof PRESETS) => {
    const preset = PRESETS[key];
    setName(preset.name);
    const presetLegs = preset.legs(atm).map((l) => {
      const nearest = strikes.reduce((prev, curr) => Math.abs(curr - l.strike) < Math.abs(prev - l.strike) ? curr : prev, strikes[0]);
      const row = chain.rows.find((r) => r.strike === nearest && r.type === l.optionType);
      return { ...l, strike: nearest, premium: row?.ltp ?? 0 };
    });
    setLegs(presetLegs);
  };

  const netPremium = legs.reduce((sum, l) => sum + (l.side === 'BUY' ? -1 : 1) * l.premium * l.lots, 0);

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
      <h3 className="text-xl font-semibold text-white mb-4">🛠 Strategy Builder</h3>

      {/* Presets */}
      <div className="flex gap-2 mb-6">
        <span className="text-sm text-gray-400 py-1">Presets:</span>
        {Object.entries(PRESETS).map(([key, p]) => (
          <button
            key={key}
            onClick={() => applyPreset(key as keyof typeof PRESETS)}
            className="px-3 py-1 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-gray-300 transition-colors"
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* Strategy name */}
      <div className="mb-4">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Strategy name (e.g. My Bull Call Spread)"
          className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Legs */}
      <div className="space-y-3 mb-4">
        {legs.map((leg, i) => (
          <div key={i} className="flex gap-3 items-center bg-gray-800 rounded-lg p-3">
            <select
              value={leg.side}
              onChange={(e) => fillPremium(i, { ...leg, side: e.target.value as 'BUY' | 'SELL' })}
              className={`px-3 py-2 rounded-lg border-0 font-medium ${leg.side === 'BUY' ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}
            >
              <option value="BUY">BUY</option>
              <option value="SELL">SELL</option>
            </select>

            <select
              value={leg.optionType}
              onChange={(e) => fillPremium(i, { ...leg, optionType: e.target.value as 'CE' | 'PE' })}
              className="px-3 py-2 bg-gray-700 rounded-lg text-white"
            >
              <option value="CE">CE (Call)</option>
              <option value="PE">PE (Put)</option>
            </select>

            <select
              value={leg.strike}
              onChange={(e) => fillPremium(i, { ...leg, strike: parseFloat(e.target.value) })}
              className="px-3 py-2 bg-gray-700 rounded-lg text-white flex-1"
            >
              {strikes.map((s) => (
                <option key={s} value={s}>{s}{s === atm ? ' (ATM)' : ''}</option>
              ))}
            </select>

            <input
              type="number"
              value={leg.lots}
              onChange={(e) => { const updated = [...legs]; updated[i] = { ...leg, lots: Math.max(1, parseInt(e.target.value) || 1) }; setLegs(updated); }}
              min={1}
              max={100}
              className="w-20 px-3 py-2 bg-gray-700 rounded-lg text-white text-center"
              title="Lots"
            />

            <div className="text-sm text-gray-400 w-24 text-right">₹{leg.premium.toFixed(2)}</div>

            {legs.length > 1 && (
              <button onClick={() => removeLeg(i)} className="text-red-400 hover:text-red-300 px-2">✕</button>
            )}
          </div>
        ))}
      </div>

      {/* Add leg + summary */}
      <div className="flex items-center justify-between">
        <div className="flex gap-3 items-center">
          {legs.length < 4 && (
            <button onClick={addLeg} className="px-4 py-2 text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-gray-300">
              + Add Leg
            </button>
          )}
          <span className={`text-sm font-medium ${netPremium >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            Net: {netPremium >= 0 ? 'Credit' : 'Debit'} ₹{Math.abs(netPremium * chain.lotSize).toFixed(2)}
          </span>
        </div>

        <button
          onClick={() => onSave(name || 'Unnamed Strategy', legs)}
          disabled={saving || legs.length === 0}
          className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 text-white font-semibold rounded-lg transition-colors"
        >
          {saving ? 'Saving...' : 'Analyze Strategy'}
        </button>
      </div>
    </div>
  );
}
