'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface DashboardStats {
  upcomingCount: number;
  pastCount: number;
  waitlistCount: number;
}

export default function CustomerDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [stats, setStats] = useState<DashboardStats>({ upcomingCount: 0, pastCount: 0, waitlistCount: 0 });
  const [recentBookings, setRecentBookings] = useState<any[]>([]);
  const [waitlists, setWaitlists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (session?.user.role === 'ADMIN') {
      router.push('/admin');
      return;
    }
    if (session?.user.role === 'ORGANISER') {
      router.push('/organiser');
      return;
    }

    async function loadDashboardData() {
      try {
        const [bookingsRes, waitlistRes] = await Promise.all([
          fetch('/api/bookings'),
          fetch('/api/waitlist'),
        ]);

        const bookingsData = await bookingsRes.json();
        const waitlistData = await waitlistRes.json();

        const bookings = bookingsData.data || [];
        const waitlistEntries = waitlistData.data || [];

        const now = new Date();
        const upcoming = bookings.filter(
          (b: any) => b.status === 'CONFIRMED' && new Date(b.event.date) >= now
        );
        const past = bookings.filter(
          (b: any) => b.status === 'CANCELLED' || new Date(b.event.date) < now
        );

        setStats({
          upcomingCount: upcoming.length,
          pastCount: past.length,
          waitlistCount: waitlistEntries.filter((w: any) => w.status === 'ACTIVE' || w.status === 'OFFERED').length,
        });

        setRecentBookings(bookings.slice(0, 5));
        setWaitlists(waitlistEntries);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadDashboardData();
    }
  }, [session, status, router]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div className="skeleton h-12 w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Welcome banner */}
      <div>
        <h1 className="text-3xl font-bold text-white">
          Welcome back, <span className="gradient-text">{session?.user.name}</span>
        </h1>
        <p className="text-dark-400 text-sm mt-1">Here is an overview of your bookings and active waitlists.</p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 border-l-4 border-l-primary-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Upcoming Bookings</p>
          <p className="text-3xl font-bold text-white mt-2">{stats.upcomingCount}</p>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-purple-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Active Waitlists</p>
          <p className="text-3xl font-bold text-white mt-2">{stats.waitlistCount}</p>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-dark-600">
          <p className="text-dark-400 text-xs uppercase font-medium">Past Bookings</p>
          <p className="text-3xl font-bold text-white mt-2">{stats.pastCount}</p>
        </div>
      </div>

      {/* Active Waitlists Section */}
      {waitlists.length > 0 && (
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-white">Active Waitlists</h2>
          <div className="space-y-3">
            {waitlists.map((w: any) => (
              <div
                key={w.id}
                className="p-4 rounded-xl bg-dark-800/40 border border-dark-700/60 flex items-center justify-between"
              >
                <div>
                  <h4 className="text-white font-semibold text-sm">{w.event.title}</h4>
                  <p className="text-dark-400 text-xs mt-0.5">
                    📍 {w.event.venue.name} · Queue Position #{w.position}
                  </p>
                </div>
                <div>
                  {w.status === 'OFFERED' ? (
                    <Link
                      href="/waitlist"
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold animate-pulse"
                    >
                      Offer Pending! Click to accept →
                    </Link>
                  ) : (
                    <span className="text-xs px-2.5 py-1 rounded bg-primary-500/10 text-primary-300 border border-primary-500/20">
                      In Queue (#{w.position})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Bookings Table */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Recent Bookings</h2>
          <Link href="/bookings" className="text-primary-400 text-xs font-medium hover:text-primary-300">
            View All →
          </Link>
        </div>

        {recentBookings.length === 0 ? (
          <p className="text-dark-400 text-sm py-4">No recent bookings found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-dark-300">
              <thead className="text-xs uppercase bg-dark-800/50 text-dark-400 border-b border-dark-800">
                <tr>
                  <th className="p-3">Reference</th>
                  <th className="p-3">Event</th>
                  <th className="p-3">Seats</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-800/60">
                {recentBookings.map((b: any) => (
                  <tr key={b.id} className="hover:bg-dark-800/30">
                    <td className="p-3 font-mono text-primary-400 font-bold">{b.reference}</td>
                    <td className="p-3 font-medium text-white">{b.event.title}</td>
                    <td className="p-3">{b.items.map((i: any) => i.seatLabel).join(', ')}</td>
                    <td className="p-3 font-bold text-white">₹{b.totalAmount}</td>
                    <td className="p-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded font-semibold ${
                          b.status === 'CONFIRMED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="p-3">
                      <Link href={`/bookings/${b.id}`} className="text-primary-400 hover:text-primary-300 text-xs font-medium">
                        View Ticket
                      </Link>
                    </td>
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
