'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { uploadChain, getToken } from '@/lib/api';

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [symbol, setSymbol] = useState('NIFTY');
  const [expiry, setExpiry] = useState('');
  const [spot, setSpot] = useState('');
  const [lotSize, setLotSize] = useState('50');
  const [snapshotTime, setSnapshotTime] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState<Array<{ row: number; reason: string }>>([]);

  useEffect(() => {
    if (!getToken()) router.push('/login');
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) { setError('Please select a CSV file'); return; }
    setError('');
    setValidationErrors([]);
    setLoading(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('symbol', symbol);
    formData.append('expiry', expiry);
    formData.append('spot', spot);
    formData.append('lotSize', lotSize);
    formData.append('snapshotTime', snapshotTime);

    try {
      const result = await uploadChain(formData);
      if (result.errors?.length > 0) {
        setValidationErrors(result.errors);
      }
      router.push(`/dashboard/chain/${result.id}`);
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string | { message?: string }; errors?: Array<{ row: number; reason: string }> } } })?.response?.data;
      const rawMsg = data?.message;
      const cleanMsg = typeof rawMsg === 'string' ? rawMsg : rawMsg?.message || 'Upload failed';
      setError(cleanMsg);
      if (data?.errors) setValidationErrors(data.errors);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800/80 bg-gray-950/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-sm text-gray-400 hover:text-white transition-colors">
              ← Dashboard
            </Link>
            <h1 className="text-lg font-bold text-white">Upload Option Chain</h1>
          </div>
          <span className="text-xs text-gray-500">CSV Snapshot</span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-6 bg-blue-950/30 border border-blue-800/40 rounded-xl px-4 py-3">
          <div className="text-xs text-blue-200/90">
            Testing with <span className="font-mono font-semibold">sample_chain.csv</span>? Expiry must be after Snapshot Time.
          </div>
          <button
            type="button"
            onClick={() => {
              setSymbol('NIFTY');
              setExpiry('2027-01-29');
              setSpot('24000');
              setLotSize('50');
              setSnapshotTime('2026-12-30T10:00');
              setError('');
            }}
            className="shrink-0 px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
          >
            Fill Sample Values
          </button>
        </div>
        {error && (
          <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm px-4 py-3 rounded-xl mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 bg-gray-900/80 border border-gray-800 rounded-2xl p-6 sm:p-8 shadow-xl">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-gray-400 mb-2">
              Option Chain CSV
            </label>
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-700 hover:border-blue-500/70 rounded-xl cursor-pointer bg-gray-950/50 transition-colors">
              <div className="text-center px-4">
                <p className="text-sm font-medium text-gray-200">
                  {file ? file.name : 'Click to choose a .csv file'}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {file
                    ? `${(file.size / 1024).toFixed(1)} KB`
                    : 'Required columns: symbol, expiry, strike, type, ltp, bid, ask, oi'}
                </p>
              </div>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-gray-400 mb-1.5">Symbol</label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full px-4 py-3 bg-gray-950/70 border border-gray-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500/60"
              >
                <option>NIFTY</option>
                <option>BANKNIFTY</option>
                <option>FINNIFTY</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-gray-400 mb-1.5">Expiry Date</label>
              <input
                type="date"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                required
                className="w-full px-4 py-3 bg-gray-950/70 border border-gray-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-gray-400 mb-1.5">Spot Price (₹)</label>
              <input
                type="number"
                value={spot}
                onChange={(e) => setSpot(e.target.value)}
                required
                step="0.05"
                className="w-full px-4 py-3 bg-gray-950/70 border border-gray-800 rounded-xl text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                placeholder="e.g. 24000"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-gray-400 mb-1.5">Lot Size</label>
              <input
                type="number"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                required
                className="w-full px-4 py-3 bg-gray-950/70 border border-gray-800 rounded-xl text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                placeholder="e.g. 50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-gray-400 mb-1.5">Snapshot Time</label>
            <input
              type="datetime-local"
              value={snapshotTime}
              onChange={(e) => setSnapshotTime(e.target.value)}
              required
              className="w-full px-4 py-3 bg-gray-950/70 border border-gray-800 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500/60"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white font-semibold rounded-xl transition-all shadow-lg shadow-blue-600/20"
          >
            {loading ? 'Validating & Uploading...' : 'Upload & Solve IVs'}
          </button>
        </form>

        {validationErrors.length > 0 && (
          <div className="mt-6 bg-amber-950/40 border border-amber-800/70 rounded-2xl p-5">
            <h3 className="text-amber-400 text-sm font-semibold mb-3">Row Validation Errors</h3>
            <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs text-amber-200/90">
              {validationErrors.map((e, i) => (
                <div key={i} className="flex gap-3 py-1 border-b border-amber-900/40 last:border-0">
                  <span className="font-mono text-amber-400 shrink-0">Row {e.row}</span>
                  <span>{e.reason}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
