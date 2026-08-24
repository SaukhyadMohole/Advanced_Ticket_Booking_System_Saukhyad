'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';

export default function SeatCategoriesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { addToast } = useToast();

  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    label: '',
    color: '#6366f1',
    sortOrder: 0,
  });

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
        setCategories(data.data || []);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch('/api/admin/seat-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        addToast(data.error?.message || 'Failed to create category', 'error');
        setSubmitting(false);
        return;
      }

      addToast('Seat category created successfully!', 'success');
      setCategories((prev) => [...prev, data.data]);
      setForm({ name: '', label: '', color: '#6366f1', sortOrder: 0 });
    } catch {
      addToast('An error occurred', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10 space-y-4">
        <div className="skeleton h-10 w-1/3" />
        <div className="skeleton h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Seat Categories Management</h1>
        <p className="text-dark-400 text-sm mt-1">Manage seat tiers (Premium, Standard, Economy) and UI color themes</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Category Form */}
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Add New Category</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Category Code Name</label>
              <input
                type="text"
                required
                placeholder="e.g. VIP"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-dark-800/50 border border-dark-700 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Display Label</label>
              <input
                type="text"
                required
                placeholder="e.g. VIP Box"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-dark-800/50 border border-dark-700 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">UI Hex Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="w-10 h-10 rounded cursor-pointer bg-transparent border-0"
                />
                <input
                  type="text"
                  required
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-xl bg-dark-800/50 border border-dark-700 text-white text-sm font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full !py-2.5 text-sm font-bold"
            >
              {submitting ? 'Saving...' : 'Add Category'}
            </button>
          </form>
        </div>

        {/* Existing Categories List */}
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Existing Tiers</h2>
          <div className="space-y-3">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between p-3.5 rounded-xl bg-dark-800/40 border border-dark-700">
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full" style={{ backgroundColor: cat.color }} />
                  <div>
                    <p className="text-white font-bold text-sm">{cat.label}</p>
                    <p className="text-dark-400 text-xs font-mono">{cat.name}</p>
                  </div>
                </div>
                <span className="text-xs text-dark-400 font-mono">{cat.color}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
