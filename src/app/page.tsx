import Link from 'next/link';
import prisma from '@/lib/db';

async function getFeaturedEvents() {
  try {
    const events = await prisma.event.findMany({
      where: { status: 'PUBLISHED', date: { gte: new Date() } },
      include: {
        venue: true,
        _count: { select: { showSeats: { where: { status: 'AVAILABLE' } } } },
        showSeats: { select: { price: true }, orderBy: { price: 'asc' }, take: 1 },
      },
      orderBy: { date: 'asc' },
      take: 6,
    });
    return events;
  } catch {
    return [];
  }
}

const eventTypeIcons: Record<string, string> = {
  MOVIE: '🎬',
  CONCERT: '🎵',
  THEATRE: '🎭',
  COMEDY: '😂',
  SPORTS: '⚽',
  OTHER: '🎪',
};

const eventTypeGradients: Record<string, string> = {
  MOVIE: 'from-blue-600 to-indigo-800',
  CONCERT: 'from-purple-600 to-pink-800',
  THEATRE: 'from-amber-600 to-orange-800',
  COMEDY: 'from-emerald-600 to-teal-800',
  SPORTS: 'from-red-600 to-rose-800',
  OTHER: 'from-slate-600 to-gray-800',
};

export default async function HomePage() {
  const events = await getFeaturedEvents();

  return (
    <div>
      {/* ─── Hero Section ──────────────────────────────────────────── */}
      <section className="relative min-h-[85vh] flex items-center overflow-hidden">
        {/* Animated background */}
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-br from-dark-950 via-primary-900/20 to-dark-950" />
          <div className="absolute top-1/4 -left-32 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl pulse-glow" />
          <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pulse-glow" style={{ animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-300 text-sm mb-8">
            <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
            Live seat availability · Real-time booking
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight mb-6 leading-tight">
            <span className="text-white">Book Your</span>
            <br />
            <span className="gradient-text">Perfect Seat</span>
          </h1>

          <p className="text-dark-300 text-lg sm:text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
            Movies, concerts, comedy shows — browse events, pick your seats on an interactive map, and get instant QR tickets delivered to your inbox.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Link
              href="/events"
              className="btn-primary text-lg !py-4 !px-8 !rounded-2xl w-full sm:w-auto"
            >
              Browse Events →
            </Link>
            <Link
              href="/register"
              className="px-8 py-4 rounded-2xl border border-dark-700 text-dark-200 hover:bg-dark-800/50 hover:border-dark-600 transition-all text-lg font-medium w-full sm:w-auto text-center"
            >
              Create Account
            </Link>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-16">
            {[
              { value: '7+', label: 'Live Events' },
              { value: '400+', label: 'Seats Available' },
              { value: 'Real-time', label: 'Seat Updates' },
              { value: 'Instant', label: 'QR Tickets' },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-2xl sm:text-3xl font-bold text-white">{stat.value}</div>
                <div className="text-dark-400 text-sm mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Event Type Filters ────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8 relative z-10">
        <div className="flex flex-wrap gap-3 justify-center">
          {['MOVIE', 'CONCERT', 'COMEDY', 'THEATRE', 'SPORTS'].map((type) => (
            <Link
              key={type}
              href={`/events?type=${type}`}
              className="glass-card glass-card-hover px-5 py-3 flex items-center gap-2 text-sm font-medium text-dark-200 hover:text-white transition-all"
            >
              <span className="text-lg">{eventTypeIcons[type]}</span>
              {type.charAt(0) + type.slice(1).toLowerCase() + 's'}
            </Link>
          ))}
        </div>
      </section>

      {/* ─── Featured Events ───────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h2 className="text-3xl font-bold text-white">Upcoming Events</h2>
            <p className="text-dark-400 mt-2">Don&apos;t miss out on these experiences</p>
          </div>
          <Link
            href="/events"
            className="text-primary-400 hover:text-primary-300 text-sm font-medium transition-colors hidden sm:block"
          >
            View All →
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="text-center py-20 glass-card">
            <p className="text-dark-400 text-lg">No upcoming events found.</p>
            <p className="text-dark-500 text-sm mt-2">Check back soon for new events!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => {
              const minPrice = event.showSeats[0]
                ? Number(event.showSeats[0].price)
                : 0;
              const available = event._count.showSeats;

              return (
                <Link
                  key={event.id}
                  href={`/events/${event.id}`}
                  className="event-card glass-card overflow-hidden group"
                >
                  {/* Poster */}
                  <div className={`relative h-48 bg-gradient-to-br ${eventTypeGradients[event.type]} overflow-hidden`}>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-6xl opacity-30 event-card-image">{eventTypeIcons[event.type]}</span>
                    </div>
                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-1 rounded-lg bg-black/40 backdrop-blur-sm text-white text-xs font-medium">
                        {event.type}
                      </span>
                    </div>
                    {available === 0 && (
                      <div className="absolute top-3 right-3">
                        <span className="px-2.5 py-1 rounded-lg bg-red-500/90 text-white text-xs font-bold">
                          SOLD OUT
                        </span>
                      </div>
                    )}
                    <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-dark-950/90 to-transparent" />
                  </div>

                  {/* Info */}
                  <div className="p-5">
                    <h3 className="text-white font-bold text-lg mb-2 line-clamp-2 group-hover:text-primary-300 transition-colors">
                      {event.title}
                    </h3>

                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-dark-400 text-sm">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {new Date(event.date).toLocaleDateString('en-IN', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="flex items-center gap-2 text-dark-400 text-sm">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        {event.venue.name}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-dark-800/50">
                      <div>
                        <span className="text-dark-500 text-xs">From</span>
                        <p className="text-primary-400 font-bold text-lg">₹{minPrice}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-xs font-medium ${available > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {available > 0 ? `${available} seats left` : 'Sold Out'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ─── How It Works ──────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-3xl font-bold text-white">How It Works</h2>
          <p className="text-dark-400 mt-2">Three simple steps to your perfect evening</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              step: '01',
              icon: '🔍',
              title: 'Browse & Discover',
              desc: 'Search movies, concerts, and live events. Filter by type, date, and venue.',
            },
            {
              step: '02',
              icon: '💺',
              title: 'Pick Your Seats',
              desc: 'Interactive seat map with real-time availability. Choose the perfect spot.',
            },
            {
              step: '03',
              icon: '🎟️',
              title: 'Book & Go',
              desc: 'Instant booking confirmation with QR code ticket delivered to your email.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="glass-card p-8 text-center group hover:border-primary-500/30 transition-all duration-300"
            >
              <div className="text-4xl mb-4">{item.icon}</div>
              <div className="text-primary-500 text-xs font-bold tracking-widest mb-2">
                STEP {item.step}
              </div>
              <h3 className="text-white text-xl font-bold mb-3">{item.title}</h3>
              <p className="text-dark-400 text-sm leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── CTA Section ───────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-20">
        <div className="glass-card p-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary-600/10 to-purple-600/10" />
          <div className="relative">
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
              Ready to Book?
            </h2>
            <p className="text-dark-300 mb-8 max-w-xl mx-auto">
              Create a free account and start booking tickets for the best events in your city.
            </p>
            <Link
              href="/register"
              className="btn-primary text-lg !py-4 !px-10 !rounded-2xl inline-block"
            >
              Get Started — It&apos;s Free
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
