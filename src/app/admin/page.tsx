'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [venues, setVenues] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }
    if (session?.user.role !== 'ADMIN') {
      router.push('/dashboard');
      return;
    }

    async function loadAdminData() {
      try {
        const [venuesRes, catsRes] = await Promise.all([
          fetch('/api/admin/venues'),
          fetch('/api/admin/seat-categories'),
        ]);

        const venuesData = await venuesRes.json();
        const catsData = await catsRes.json();

        setVenues(venuesData.data || []);
        setCategories(catsData.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadAdminData();
    }
  }, [session, status, router]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div className="skeleton h-10 w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="skeleton h-32" />
          <div className="skeleton h-32" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-dark-400 text-sm mt-1">Configure venues, seat maps, and seat category tiers</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/categories" className="px-4 py-2.5 rounded-xl bg-dark-800 hover:bg-dark-700 text-white text-sm font-semibold border border-dark-700">
            Categories
          </Link>
          <Link href="/admin/venues/new" className="btn-primary !py-2.5 !px-4 text-sm font-bold">
            + Create Venue Layout
          </Link>
        </div>
      </div>

      {/* Venues Overview */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Configured Venues ({venues.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {venues.map((venue) => (
            <div key={venue.id} className="p-5 rounded-xl bg-dark-800/40 border border-dark-700/60 space-y-2">
              <h3 className="text-white font-bold text-base">{venue.name}</h3>
              <p className="text-dark-400 text-xs">📍 {venue.address}, {venue.city}</p>
              <div className="pt-2 flex justify-between items-center text-xs border-t border-dark-800">
                <span className="text-dark-300">Total Seats: <strong>{venue.totalSeats}</strong></span>
                <span className="text-dark-300">Events Hosted: <strong>{venue._count?.events || 0}</strong></span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Seat Categories Overview */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Seat Categories ({categories.length})</h2>
        <div className="flex flex-wrap gap-4">
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center gap-3 p-3 rounded-xl bg-dark-800/40 border border-dark-700">
              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: cat.color }} />
              <div>
                <p className="text-white font-bold text-sm">{cat.label}</p>
                <p className="text-dark-400 text-xs">{cat.name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
