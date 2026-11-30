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
  // Merge both curves into one dataset
  const data = payoffCurve.map((p, i) => ({
    spot: Number(p.spot.toFixed(0)),
    expiry: Number(p.payoff.toFixed(0)),
    today: todayCurve[i] ? Number(todayCurve[i].payoff.toFixed(0)) : 0,
  }));

  // Sample data for performance (~100 points max)
  const step = Math.max(1, Math.floor(data.length / 100));
  const sampled = data.filter((_, i) => i % step === 0 || i === data.length - 1);

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
      <h3 className="text-lg font-semibold text-white mb-4">📈 Payoff Diagram</h3>
      <ResponsiveContainer width="100%" height={400}>
        <LineChart data={sampled} margin={{ top: 10, right: 30, left: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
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
            contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
            labelStyle={{ color: '#9CA3AF' }}
            formatter={(value: unknown, name: unknown) => [`₹${Number(value).toLocaleString()}`, name === 'expiry' ? 'At Expiry' : "Today's P&L"]}
            labelFormatter={(label) => `Spot: ₹${Number(label).toLocaleString()}`}
          />
          <Legend
            formatter={(value) => value === 'expiry' ? 'At Expiry' : "Today's P&L"}
            wrapperStyle={{ color: '#9CA3AF' }}
          />
          <ReferenceLine y={0} stroke="#6B7280" strokeDasharray="3 3" />
          <ReferenceLine x={spot} stroke="#818CF8" strokeDasharray="5 5" label={{ value: 'Spot', fill: '#818CF8', fontSize: 12 }} />
          {breakevens.map((be, i) => (
            <ReferenceLine key={i} x={Number(be.toFixed(0))} stroke="#F59E0B" strokeDasharray="3 3" />
          ))}
          <Line type="monotone" dataKey="expiry" stroke="#3B82F6" strokeWidth={2} dot={false} name="expiry" />
          <Line type="monotone" dataKey="today" stroke="#A855F7" strokeWidth={2} dot={false} name="today" strokeDasharray="5 5" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
