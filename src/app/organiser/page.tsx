'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function OrganiserDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }
    if (session?.user.role !== 'ORGANISER' && session?.user.role !== 'ADMIN') {
      router.push('/dashboard');
      return;
    }

    async function loadOrganiserData() {
      try {
        const res = await fetch('/api/organiser/events');
        const data = await res.json();
        if (data.data) {
          setEvents(data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadOrganiserData();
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

  const totalEvents = events.length;
  const totalBookings = events.reduce((sum, e) => sum + (e._count?.bookings || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Organiser Dashboard</h1>
          <p className="text-dark-400 text-sm mt-1">Manage events, track ticket sales, and view revenues</p>
        </div>
        <Link href="/organiser/events/new" className="btn-primary !py-3 !px-5 text-sm font-bold">
          + Create New Event
        </Link>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 border-l-4 border-l-primary-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Total Events</p>
          <p className="text-3xl font-bold text-white mt-2">{totalEvents}</p>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-purple-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Total Confirmed Bookings</p>
          <p className="text-3xl font-bold text-white mt-2">{totalBookings}</p>
        </div>
        <div className="glass-card p-6 border-l-4 border-l-emerald-500">
          <p className="text-dark-400 text-xs uppercase font-medium">Active Venues</p>
          <p className="text-3xl font-bold text-white mt-2">
            {new Set(events.map((e) => e.venueId)).size}
          </p>
        </div>
      </div>

      {/* Events List */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Your Managed Events</h2>
        {events.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-dark-400 text-sm">No events created yet.</p>
            <Link href="/organiser/events/new" className="text-primary-400 text-sm font-medium hover:underline mt-2 inline-block">
              Create your first event →
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {events.map((event) => (
              <div
                key={event.id}
                className="p-5 rounded-xl bg-dark-800/40 border border-dark-700/60 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-primary-500/20 text-primary-300 font-medium">
                      {event.type}
                    </span>
                    <span className="text-xs text-emerald-400 font-semibold">{event.status}</span>
                  </div>
                  <h3 className="text-white font-bold text-base">{event.title}</h3>
                  <p className="text-dark-400 text-xs mt-1">📍 {event.venue.name}</p>
                  <p className="text-dark-400 text-xs">
                    📅 {new Date(event.date).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-dark-800">
                  <span className="text-xs text-dark-300">
                    Bookings: <strong>{event._count?.bookings || 0}</strong>
                  </span>
                  <Link
                    href={`/organiser/events/${event.id}`}
                    className="text-primary-400 hover:text-primary-300 text-xs font-semibold"
                  >
                    Analytics & Details →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
