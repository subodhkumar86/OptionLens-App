'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { uploadChain, getToken } from '@/lib/api';
import { useEffect } from 'react';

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
      const data = (err as { response?: { data?: { message?: string; errors?: Array<{ row: number; reason: string }> } } })?.response?.data;
      setError(typeof data?.message === 'string' ? data.message : JSON.stringify(data?.message || 'Upload failed'));
      if (data?.errors) setValidationErrors(data.errors);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-400 hover:text-white">← Back</Link>
          <h1 className="text-xl font-bold">Upload Option Chain</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg mb-6">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">CSV File</label>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-medium file:cursor-pointer hover:file:bg-blue-700"
            />
            <p className="text-xs text-gray-500 mt-1">Columns: symbol, expiry, strike, type, ltp, bid, ask, oi</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Symbol</label>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-blue-500"
              >
                <option>NIFTY</option>
                <option>BANKNIFTY</option>
                <option>FINNIFTY</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Expiry Date</label>
              <input
                type="date"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                required
                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Spot Price</label>
              <input
                type="number"
                value={spot}
                onChange={(e) => setSpot(e.target.value)}
                required
                step="0.05"
                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 24000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Lot Size</label>
              <input
                type="number"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                required
                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 50"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Snapshot Time</label>
            <input
              type="datetime-local"
              value={snapshotTime}
              onChange={(e) => setSnapshotTime(e.target.value)}
              required
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 text-white font-semibold rounded-lg transition-colors"
          >
            {loading ? 'Uploading...' : 'Upload Chain'}
          </button>
        </form>

        {validationErrors.length > 0 && (
          <div className="mt-6 bg-yellow-900/30 border border-yellow-700 rounded-lg p-4">
            <h3 className="text-yellow-400 font-medium mb-2">⚠ Validation Warnings</h3>
            <ul className="text-sm text-yellow-300 space-y-1">
              {validationErrors.map((e, i) => (
                <li key={i}>Row {e.row}: {e.reason}</li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
