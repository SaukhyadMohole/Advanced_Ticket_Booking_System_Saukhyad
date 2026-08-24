'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';

interface RowConfig {
  label: string;
  seatsCount: number;
  categoryId: string;
}

export default function CreateVenuePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { addToast } = useToast();

  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [rows, setRows] = useState<RowConfig[]>([
    { label: 'A', seatsCount: 10, categoryId: '' },
    { label: 'B', seatsCount: 10, categoryId: '' },
    { label: 'C', seatsCount: 12, categoryId: '' },
  ]);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }
    if (session?.user.role !== 'ADMIN') {
      router.push('/dashboard');
      return;
    }

    async function loadCategories() {
      try {
        const res = await fetch('/api/admin/seat-categories');
        const data = await res.json();
        const cats = data.data || [];
        setCategories(cats);
        if (cats.length > 0) {
          setRows((prev) =>
            prev.map((r, idx) => ({
              ...r,
              categoryId: idx === 0 ? cats[0].id : cats[1]?.id || cats[0].id,
            }))
          );
        }
      } catch {
        addToast('Failed to load categories', 'error');
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadCategories();
    }
  }, [session, status, router, addToast]);

  const addRow = () => {
    const nextLabel = String.fromCharCode(65 + rows.length); // A, B, C...
    setRows([
      ...rows,
      { label: nextLabel, seatsCount: 10, categoryId: categories[0]?.id || '' },
    ]);
  };

  const removeRow = (index: number) => {
    if (rows.length <= 1) return;
    setRows(rows.filter((_, i) => i !== index));
  };

  const updateRow = (index: number, key: keyof RowConfig, value: any) => {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [key]: value } : r))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch('/api/admin/venues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          address,
          city,
          rows,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        addToast(data.error?.message || 'Failed to create venue', 'error');
        setSubmitting(false);
        return;
      }

      addToast('Venue and seat layout configured successfully!', 'success');
      router.push('/admin');
    } catch {
      addToast('An error occurred', 'error');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10 space-y-4">
        <div className="skeleton h-10 w-1/3" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  const totalSeats = rows.reduce((sum, r) => sum + (Number(r.seatsCount) || 0), 0);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Configure Venue & Seat Layout</h1>
        <p className="text-dark-400 text-sm mt-1">Define row labels, seat counts, and seat category tiers</p>
      </div>

      <div className="glass-card p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-2">Venue Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Royal Opera House"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-dark-800/50 border border-dark-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-2">Address</label>
              <input
                type="text"
                required
                placeholder="e.g. 104 MG Road"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-dark-800/50 border border-dark-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-2">City</label>
              <input
                type="text"
                required
                placeholder="e.g. Mumbai"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-dark-800/50 border border-dark-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
              />
            </div>
          </div>

          {/* Seat Layout Builder */}
          <div className="border-t border-dark-800 pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-white font-semibold text-base">Seat Layout Builder</h3>
                <p className="text-dark-400 text-xs">Total configured seats: <strong className="text-primary-400">{totalSeats}</strong></p>
              </div>
              <button
                type="button"
                onClick={addRow}
                className="px-3 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-700 text-white text-xs font-semibold border border-dark-700"
              >
                + Add Row
              </button>
            </div>

            <div className="space-y-3">
              {rows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-3 p-3 rounded-xl bg-dark-800/40 border border-dark-700">
                  <div className="w-16">
                    <label className="text-xs text-dark-400 block mb-1">Row</label>
                    <input
                      type="text"
                      required
                      value={row.label}
                      onChange={(e) => updateRow(idx, 'label', e.target.value)}
                      className="w-full px-2 py-1 rounded bg-dark-800 border border-dark-700 text-white text-center text-sm font-bold uppercase"
                    />
                  </div>
                  <div className="w-28">
                    <label className="text-xs text-dark-400 block mb-1">Seats Count</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      required
                      value={row.seatsCount}
                      onChange={(e) => updateRow(idx, 'seatsCount', Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded bg-dark-800 border border-dark-700 text-white text-sm"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-dark-400 block mb-1">Category</label>
                    <select
                      value={row.categoryId}
                      onChange={(e) => updateRow(idx, 'categoryId', e.target.value)}
                      className="w-full px-3 py-1.5 rounded bg-dark-800 border border-dark-700 text-white text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label} ({c.name})
                        </option>
                      ))}
                    </select>
                  </div>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="text-red-400 hover:text-red-300 text-xs px-2 py-1 rounded border border-red-500/20 mt-5"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Visual Preview */}
          <div className="border-t border-dark-800 pt-6">
            <h4 className="text-dark-400 text-xs font-semibold uppercase mb-3 text-center">Seat Map Preview</h4>
            <div className="p-4 rounded-xl bg-dark-900/60 border border-dark-800 space-y-2 max-h-48 overflow-y-auto">
              {rows.map((row, i) => (
                <div key={i} className="flex items-center justify-center gap-1">
                  <span className="w-6 text-xs text-dark-500 font-mono text-right mr-2">{row.label}</span>
                  {[...Array(Math.min(row.seatsCount, 20))].map((_, j) => (
                    <div
                      key={j}
                      className="w-6 h-6 rounded bg-primary-500/20 border border-primary-500/40 text-[9px] text-primary-300 flex items-center justify-center font-bold"
                    >
                      {j + 1}
                    </div>
                  ))}
                  {row.seatsCount > 20 && <span className="text-dark-500 text-xs ml-1">+{row.seatsCount - 20}</span>}
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full !py-3.5 text-center font-bold"
          >
            {submitting ? 'Generating Seat Layout...' : 'Save Venue & Layout'}
          </button>
        </form>
      </div>
    </div>
  );
}
