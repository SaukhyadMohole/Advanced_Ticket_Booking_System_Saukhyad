'use client';

import { useState, useEffect, use } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function OrganiserEventAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: session, status } = useSession();
  const router = useRouter();

  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    async function loadAnalytics() {
      try {
        const res = await fetch(`/api/organiser/events/${id}/analytics`);
        const data = await res.json();
        if (data.data) {
          setAnalytics(data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadAnalytics();
    }
  }, [id, session, status, router]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div className="skeleton h-10 w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
        </div>
      </div>
    );
  }

  if (!analytics) return null;

  const { event, summary, categories, recentBookings } = analytics;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link href="/organiser" className="text-primary-400 text-xs font-medium hover:underline">
            ← Back to Organiser Dashboard
          </Link>
          <h1 className="text-3xl font-bold text-white mt-1">{event.title}</h1>
          <p className="text-dark-400 text-sm">📍 {event.venue} · 📅 {new Date(event.date).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
        </div>
      </div>

      {/* Analytics Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card p-6 border-l-4 border-l-emerald-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Total Revenue</p>
          <p className="text-3xl font-bold text-emerald-400 mt-2">₹{summary.totalRevenue}</p>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-primary-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Occupancy Rate</p>
          <p className="text-3xl font-bold text-white mt-2">{summary.occupancyRate}%</p>
          <p className="text-dark-400 text-xs mt-1">{summary.bookedSeats} of {summary.totalSeats} booked</p>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-purple-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Confirmed Bookings</p>
          <p className="text-3xl font-bold text-white mt-2">{summary.totalBookings}</p>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-amber-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Seats Available</p>
          <p className="text-3xl font-bold text-white mt-2">{summary.availableSeats}</p>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Seat Category Performance</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {categories.map((cat: any, i: number) => (
            <div key={i} className="p-4 rounded-xl bg-dark-800/40 border border-dark-700/60 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-white font-bold text-sm">{cat.name}</span>
                <span className="text-emerald-400 text-xs font-bold">₹{cat.revenue}</span>
              </div>
              <div className="text-xs text-dark-300 space-y-1">
                <p>Booked: {cat.booked} / {cat.total}</p>
                <p>Held: {cat.held}</p>
                <p>Available: {cat.available}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Event Bookings */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Recent Event Bookings</h2>
        {recentBookings.length === 0 ? (
          <p className="text-dark-400 text-sm">No bookings yet for this event.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-dark-300">
              <thead className="text-xs uppercase bg-dark-800/50 text-dark-400 border-b border-dark-800">
                <tr>
                  <th className="p-3">Reference</th>
                  <th className="p-3">Seats</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-800/60">
                {recentBookings.map((b: any) => (
                  <tr key={b.id}>
                    <td className="p-3 font-mono text-primary-400 font-bold">{b.reference}</td>
                    <td className="p-3">{b.seats}</td>
                    <td className="p-3 font-bold text-white">₹{b.amount}</td>
                    <td className="p-3 text-xs">{new Date(b.date).toLocaleDateString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
