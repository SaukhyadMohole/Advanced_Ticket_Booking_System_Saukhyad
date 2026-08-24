'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';

interface Category {
  id: string;
  name: string;
  label: string;
}

interface Venue {
  id: string;
  name: string;
  city: string;
}

export default function CreateEventPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { addToast } = useToast();

  const [venues, setVenues] = useState<Venue[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    type: 'MOVIE',
    venueId: '',
    date: '',
    posterUrl: '',
    pricing: [] as { categoryId: string; price: number }[],
  });

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }
    if (session?.user.role !== 'ORGANISER' && session?.user.role !== 'ADMIN') {
      router.push('/dashboard');
      return;
    }

    async function loadFormMetadata() {
      try {
        const [venuesRes, catsRes] = await Promise.all([
          fetch('/api/admin/venues'),
          fetch('/api/admin/seat-categories'),
        ]);

        const venuesData = await venuesRes.json();
        const catsData = await catsRes.json();

        const loadedVenues = venuesData.data || [];
        const loadedCats = catsData.data || [];

        setVenues(loadedVenues);
        setCategories(loadedCats);

        if (loadedVenues.length > 0) {
          setForm((prev) => ({ ...prev, venueId: loadedVenues[0].id }));
        }

        if (loadedCats.length > 0) {
          setForm((prev) => ({
            ...prev,
            pricing: loadedCats.map((c: any) => ({ categoryId: c.id, price: 499 })),
          }));
        }
      } catch (err) {
        addToast('Failed to load venue & category options', 'error');
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadFormMetadata();
    }
  }, [session, status, router, addToast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch('/api/organiser/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          date: new Date(form.date).toISOString(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        addToast(data.error?.message || 'Failed to create event', 'error');
        setSubmitting(false);
        return;
      }

      addToast('Event created successfully with full seat inventory!', 'success');
      router.push('/organiser');
    } catch {
      addToast('An error occurred', 'error');
      setSubmitting(false);
    }
  };

  const handlePriceChange = (categoryId: string, price: number) => {
    setForm((prev) => ({
      ...prev,
      pricing: prev.pricing.map((p) =>
        p.categoryId === categoryId ? { ...p, price } : p
      ),
    }));
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
        <div className="skeleton h-10 w-1/3" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">Create New Event</h1>
        <p className="text-dark-400 text-sm mt-1">Configure event details and category-based pricing</p>
      </div>

      <div className="glass-card p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-dark-300 mb-2">Event Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Interstellar IMAX Re-Release"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-4 py-3 rounded-xl bg-dark-800/50 border border-dark-700 text-white placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-dark-300 mb-2">Event Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-dark-800/50 border border-dark-700 text-white focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
              >
                <option value="MOVIE">🎬 Movie</option>
                <option value="CONCERT">🎵 Concert</option>
                <option value="COMEDY">😂 Comedy</option>
                <option value="THEATRE">🎭 Theatre</option>
                <option value="SPORTS">⚽ Sports</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-dark-300 mb-2">Venue</label>
              <select
                value={form.venueId}
                onChange={(e) => setForm({ ...form, venueId: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-dark-800/50 border border-dark-700 text-white focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.city})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-dark-300 mb-2">Date & Time</label>
            <input
              type="datetime-local"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full px-4 py-3 rounded-xl bg-dark-800/50 border border-dark-700 text-white focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-dark-300 mb-2">Description</label>
            <textarea
              required
              rows={4}
              placeholder="Full description of the event..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-4 py-3 rounded-xl bg-dark-800/50 border border-dark-700 text-white placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
            />
          </div>

          {/* Pricing Config */}
          <div className="border-t border-dark-800 pt-6">
            <h3 className="text-white font-semibold text-sm mb-4">Set Seat Pricing by Category</h3>
            <div className="space-y-3">
              {categories.map((cat) => {
                const currentPricing = form.pricing.find((p) => p.categoryId === cat.id);
                return (
                  <div key={cat.id} className="flex items-center justify-between p-3 rounded-xl bg-dark-800/40 border border-dark-700">
                    <span className="text-white text-sm font-medium">{cat.label} ({cat.name})</span>
                    <div className="flex items-center gap-2">
                      <span className="text-dark-400 text-sm">₹</span>
                      <input
                        type="number"
                        min="1"
                        value={currentPricing?.price || 0}
                        onChange={(e) => handlePriceChange(cat.id, Number(e.target.value))}
                        className="w-28 px-3 py-1.5 rounded-lg bg-dark-800 border border-dark-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full !py-3.5 text-center font-bold"
          >
            {submitting ? 'Generating ShowSeat Inventory...' : 'Create Event & Publish'}
          </button>
        </form>
      </div>
    </div>
  );
}
