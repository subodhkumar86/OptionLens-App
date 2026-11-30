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
  longStraddle: {
    name: 'Long Straddle',
    legs: (atm: number) => [
      { side: 'BUY' as const, optionType: 'CE' as const, strike: atm, lots: 1, premium: 0 },
      { side: 'BUY' as const, optionType: 'PE' as const, strike: atm, lots: 1, premium: 0 },
    ],
  },
  bullCallSpread: {
    name: 'Bull Call Spread',
    legs: (atm: number) => [
      { side: 'BUY' as const, optionType: 'CE' as const, strike: atm, lots: 1, premium: 0 },
      { side: 'SELL' as const, optionType: 'CE' as const, strike: atm + 500, lots: 1, premium: 0 },
    ],
  },
  ironCondor: {
    name: 'Iron Condor',
    legs: (atm: number) => [
      { side: 'BUY' as const, optionType: 'PE' as const, strike: atm - 1000, lots: 1, premium: 0 },
      { side: 'SELL' as const, optionType: 'PE' as const, strike: atm - 500, lots: 1, premium: 0 },
      { side: 'SELL' as const, optionType: 'CE' as const, strike: atm + 500, lots: 1, premium: 0 },
      { side: 'BUY' as const, optionType: 'CE' as const, strike: atm + 1000, lots: 1, premium: 0 },
    ],
  },
};

export default function StrategyBuilder({ chain, onSave, saving }: Props) {
  const strikes = [...new Set(chain.rows.map((r) => r.strike))].sort((a, b) => a - b);
  const atm = strikes.reduce(
    (prev, curr) => (Math.abs(curr - chain.spot) < Math.abs(prev - chain.spot) ? curr : prev),
    strikes[0],
  );

  const initialRow = chain.rows.find((r) => r.strike === atm && r.type === 'CE');
  const [name, setName] = useState('');
  const [legs, setLegs] = useState<Leg[]>([
    { side: 'BUY', optionType: 'CE', strike: atm, lots: 1, premium: initialRow?.ltp ?? 0 },
  ]);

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
      const nearest = strikes.reduce(
        (prev, curr) => (Math.abs(curr - l.strike) < Math.abs(prev - l.strike) ? curr : prev),
        strikes[0],
      );
      const row = chain.rows.find((r) => r.strike === nearest && r.type === l.optionType);
      return { ...l, strike: nearest, premium: row?.ltp ?? 0 };
    });
    setLegs(presetLegs);
  };

  const netPremium = legs.reduce(
    (sum, l) => sum + (l.side === 'BUY' ? -1 : 1) * l.premium * l.lots,
    0,
  );

  return (
    <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-lg font-bold text-white">Strategy Builder</h3>
          <p className="text-xs text-gray-400">Combine 1–4 legs or pick a preset below</p>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-gray-500 mr-1">Presets:</span>
          {Object.entries(PRESETS).map(([key, p]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key as keyof typeof PRESETS)}
              className="px-3 py-1.5 text-xs font-medium bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-blue-500/50 rounded-lg text-gray-200 transition-colors"
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Strategy name */}
      <div className="mb-5">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Strategy name (e.g. NIFTY Bull Call Spread)"
          className="w-full px-4 py-3 bg-gray-950/70 border border-gray-800 rounded-xl text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500/60"
        />
      </div>

      {/* Legs */}
      <div className="space-y-3 mb-6">
        {legs.map((leg, i) => (
          <div
            key={i}
            className="flex flex-wrap sm:flex-nowrap gap-3 items-center bg-gray-950/60 border border-gray-800/80 rounded-xl p-3"
          >
            {/* Side toggle */}
            <div className="flex rounded-lg overflow-hidden border border-gray-800">
              {(['BUY', 'SELL'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => fillPremium(i, { ...leg, side })}
                  className={`px-3 py-1.5 text-xs font-bold transition-colors ${
                    leg.side === side
                      ? side === 'BUY'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                      : 'bg-gray-900 text-gray-400 hover:text-white'
                  }`}
                >
                  {side}
                </button>
              ))}
            </div>

            {/* CE/PE toggle */}
            <div className="flex rounded-lg overflow-hidden border border-gray-800">
              {(['CE', 'PE'] as const).map((optionType) => (
                <button
                  key={optionType}
                  type="button"
                  onClick={() => fillPremium(i, { ...leg, optionType })}
                  className={`px-3 py-1.5 text-xs font-bold transition-colors ${
                    leg.optionType === optionType
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-900 text-gray-400 hover:text-white'
                  }`}
                >
                  {optionType}
                </button>
              ))}
            </div>

            <select
              value={leg.strike}
              onChange={(e) => fillPremium(i, { ...leg, strike: parseFloat(e.target.value) })}
              className="px-3 py-2 bg-gray-900 border border-gray-800 rounded-lg text-sm text-white flex-1 min-w-[120px] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              {strikes.map((s) => (
                <option key={s} value={s}>
                  {s}{s === atm ? ' (ATM)' : ''}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-gray-500">Lots</span>
              <input
                type="number"
                value={leg.lots}
                onChange={(e) => {
                  const updated = [...legs];
                  updated[i] = { ...leg, lots: Math.max(1, parseInt(e.target.value) || 1) };
                  setLegs(updated);
                }}
                min={1}
                max={100}
                className="w-16 px-2.5 py-2 bg-gray-900 border border-gray-800 rounded-lg text-sm text-white text-center"
              />
            </div>

            <div className="text-sm font-mono text-gray-300 w-24 text-right">
              ₹{leg.premium.toFixed(2)}
            </div>

            {legs.length > 1 && (
              <button
                type="button"
                onClick={() => removeLeg(i)}
                className="text-gray-500 hover:text-rose-400 px-2 py-1 transition-colors"
                title="Remove leg"
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-gray-800">
        <div className="flex gap-4 items-center">
          {legs.length < 4 && (
            <button
              type="button"
              onClick={addLeg}
              className="px-4 py-2 text-xs font-medium bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-gray-200 transition-colors"
            >
              + Add Leg ({legs.length}/4)
            </button>
          )}
          <div className="text-sm">
            <span className="text-gray-400 mr-1.5">Net Premium:</span>
            <span className={`font-bold ${netPremium >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {netPremium >= 0 ? 'Credit' : 'Debit'} ₹{Math.abs(netPremium * chain.lotSize).toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSave(name || 'Unnamed Strategy', legs)}
          disabled={saving || legs.length === 0}
          className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-all shadow-lg shadow-purple-600/20"
        >
          {saving ? 'Computing...' : 'Analyse Strategy →'}
        </button>
      </div>
    </div>
  );
}
