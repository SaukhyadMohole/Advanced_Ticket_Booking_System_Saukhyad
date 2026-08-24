'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

export const dynamic = 'force-dynamic';

const eventTypeIcons: Record<string, string> = {
  MOVIE: '🎬', CONCERT: '🎵', THEATRE: '🎭', COMEDY: '😂', SPORTS: '⚽', OTHER: '🎪',
};

const eventTypeGradients: Record<string, string> = {
  MOVIE: 'from-blue-600 to-indigo-800', CONCERT: 'from-purple-600 to-pink-800',
  THEATRE: 'from-amber-600 to-orange-800', COMEDY: 'from-emerald-600 to-teal-800',
  SPORTS: 'from-red-600 to-rose-800', OTHER: 'from-slate-600 to-gray-800',
};

interface EventData {
  id: string;
  title: string;
  description: string;
  type: string;
  date: string;
  venue: { name: string; city: string };
  minPrice: number;
  availableSeats: number;
  isSoldOut: boolean;
}

function EventsContent() {
  const searchParams = useSearchParams();
  const [events, setEvents] = useState<EventData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [type, setType] = useState(searchParams.get('type') || '');
  const [sort, setSort] = useState('date_asc');

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (type) params.set('type', type);
    if (sort) params.set('sort', sort);

    try {
      const res = await fetch(`/api/events?${params.toString()}`);
      const data = await res.json();
      setEvents(data.data?.events || []);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [search, type, sort]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">All Events</h1>
        <p className="text-dark-400 mt-1">Find your next experience</p>
      </div>

      <div className="glass-card p-4 mb-8 flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search events..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-dark-800/50 border border-dark-700 text-white placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-all text-sm"
          />
        </div>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-dark-800/50 border border-dark-700 text-dark-200 focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
        >
          <option value="">All Types</option>
          {['MOVIE', 'CONCERT', 'THEATRE', 'COMEDY', 'SPORTS'].map((t) => (
            <option key={t} value={t}>
              {eventTypeIcons[t]} {t.charAt(0) + t.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-dark-800/50 border border-dark-700 text-dark-200 focus:outline-none focus:ring-2 focus:ring-primary-500/50 text-sm"
        >
          <option value="date_asc">Date: Earliest</option>
          <option value="date_desc">Date: Latest</option>
          <option value="title_asc">Title: A-Z</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="glass-card overflow-hidden">
              <div className="skeleton h-48" />
              <div className="p-5 space-y-3">
                <div className="skeleton h-6 w-3/4" />
                <div className="skeleton h-4 w-1/2" />
                <div className="skeleton h-4 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-20 glass-card">
          <p className="text-4xl mb-4">🔍</p>
          <p className="text-dark-300 text-lg font-medium">No events found</p>
          <p className="text-dark-500 text-sm mt-2">Try adjusting your filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <Link
              key={event.id}
              href={`/events/${event.id}`}
              className="event-card glass-card overflow-hidden group"
            >
              <div className={`relative h-44 bg-gradient-to-br ${eventTypeGradients[event.type] || eventTypeGradients.OTHER} overflow-hidden`}>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-6xl opacity-30 event-card-image">{eventTypeIcons[event.type] || '🎪'}</span>
                </div>
                <div className="absolute top-3 left-3">
                  <span className="px-2.5 py-1 rounded-lg bg-black/40 backdrop-blur-sm text-white text-xs font-medium">
                    {event.type}
                  </span>
                </div>
                {event.isSoldOut && (
                  <div className="absolute top-3 right-3">
                    <span className="px-2.5 py-1 rounded-lg bg-red-500/90 text-white text-xs font-bold">SOLD OUT</span>
                  </div>
                )}
              </div>
              <div className="p-5">
                <h3 className="text-white font-bold text-lg mb-2 line-clamp-2 group-hover:text-primary-300 transition-colors">
                  {event.title}
                </h3>
                <div className="space-y-1.5 mb-4">
                  <p className="text-dark-400 text-sm flex items-center gap-2">
                    📅 {new Date(event.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                    {' · '}
                    {new Date(event.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <p className="text-dark-400 text-sm flex items-center gap-2">
                    📍 {event.venue.name}, {event.venue.city}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-dark-800/50">
                  <div>
                    <span className="text-dark-500 text-xs">From</span>
                    <p className="text-primary-400 font-bold">₹{event.minPrice}</p>
                  </div>
                  <span className={`text-xs font-medium ${event.availableSeats > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {event.availableSeats > 0 ? `${event.availableSeats} seats` : 'Sold Out'}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-12 text-center text-dark-400">Loading Events...</div>}>
      <EventsContent />
    </Suspense>
  );
}
