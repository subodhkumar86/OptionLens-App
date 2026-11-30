'use client';

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer, Legend } from 'recharts';

interface PayoffPoint {
  spot: number;
  payoff: number;
}

interface Props {
  payoffCurve: PayoffPoint[];
  todayCurve: PayoffPoint[];
  breakevens: number[];
  spot: number;
}

export default function PayoffChart({ payoffCurve, todayCurve, breakevens, spot }: Props) {
  const data = payoffCurve.map((p, i) => ({
    spot: Number(p.spot.toFixed(0)),
    expiry: Number(p.payoff.toFixed(0)),
    today: todayCurve[i] ? Number(todayCurve[i].payoff.toFixed(0)) : 0,
  }));

  const step = Math.max(1, Math.floor(data.length / 100));
  const sampled = data.filter((_, i) => i % step === 0 || i === data.length - 1);

  return (
    <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h3 className="text-lg font-bold text-white">Payoff Diagram</h3>
          <p className="text-xs text-gray-400">Expiry P&amp;L vs. theoretical Black-Scholes P&amp;L today</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="px-2.5 py-1 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/20">
            Spot: ₹{spot.toLocaleString()}
          </span>
          {breakevens.length > 0 && (
            <span className="px-2.5 py-1 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/20">
              BE: {breakevens.map((b) => `₹${b.toFixed(0)}`).join(' / ')}
            </span>
          )}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={sampled} margin={{ top: 10, right: 24, left: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
          <XAxis
            dataKey="spot"
            stroke="#9CA3AF"
            fontSize={12}
            tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`}
          />
          <YAxis
            stroke="#9CA3AF"
            fontSize={12}
            tickFormatter={(v) => `₹${(v / 1000).toFixed(1)}k`}
          />
          <Tooltip
            contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '12px' }}
            labelStyle={{ color: '#9CA3AF', marginBottom: '4px' }}
            formatter={(value: unknown, name: unknown) => [
              `₹${Number(value).toLocaleString()}`,
              name === 'expiry' ? 'At Expiry' : "Today's P&L",
            ]}
            labelFormatter={(label) => `Spot: ₹${Number(label).toLocaleString()}`}
          />
          <Legend
            formatter={(value) => (value === 'expiry' ? 'At Expiry' : "Today's P&L")}
            wrapperStyle={{ color: '#9CA3AF', paddingTop: '12px' }}
          />
          <ReferenceLine y={0} stroke="#4B5563" strokeDasharray="3 3" />
          <ReferenceLine x={spot} stroke="#818CF8" strokeDasharray="5 5" label={{ value: 'Spot', fill: '#818CF8', fontSize: 12 }} />
          {breakevens.map((be, i) => (
            <ReferenceLine key={i} x={Number(be.toFixed(0))} stroke="#F59E0B" strokeDasharray="3 3" />
          ))}
          <Line type="monotone" dataKey="expiry" stroke="#3B82F6" strokeWidth={2.5} dot={false} name="expiry" />
          <Line type="monotone" dataKey="today" stroke="#A855F7" strokeWidth={2.5} dot={false} name="today" strokeDasharray="5 5" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
