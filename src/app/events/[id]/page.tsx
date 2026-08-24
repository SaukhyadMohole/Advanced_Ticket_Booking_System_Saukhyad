import Link from 'next/link';
import prisma from '@/lib/db';
import { notFound } from 'next/navigation';

const eventTypeIcons: Record<string, string> = {
  MOVIE: '🎬', CONCERT: '🎵', THEATRE: '🎭', COMEDY: '😂', SPORTS: '⚽', OTHER: '🎪',
};

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      venue: true,
      organiser: { select: { name: true } },
      showSeats: { include: { category: true } },
    },
  });

  if (!event) notFound();

  // Category pricing
  const categoryMap = new Map<string, { name: string; color: string; price: number; total: number; available: number }>();
  event.showSeats.forEach((s) => {
    const c = categoryMap.get(s.categoryId) || { name: s.category.name, color: s.category.color, price: Number(s.price), total: 0, available: 0 };
    c.total++;
    if (s.status === 'AVAILABLE') c.available++;
    categoryMap.set(s.categoryId, c);
  });
  const categories = Array.from(categoryMap.entries());

  const totalAvailable = event.showSeats.filter((s) => s.status === 'AVAILABLE').length;
  const isSoldOut = totalAvailable === 0;

  const formattedDate = new Date(event.date).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  const formattedTime = new Date(event.date).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Banner */}
      <div className="glass-card overflow-hidden mb-8">
        <div className="relative h-64 sm:h-80 bg-gradient-to-br from-primary-600/30 to-purple-800/30">
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-8xl opacity-20">{eventTypeIcons[event.type] || '🎪'}</span>
          </div>
          <div className="absolute bottom-0 inset-x-0 p-6 bg-gradient-to-t from-dark-950 via-dark-950/80 to-transparent">
            <div className="flex items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-lg bg-primary-500/20 text-primary-300 text-xs font-medium">
                {event.type}
              </span>
              {isSoldOut && (
                <span className="px-3 py-1 rounded-lg bg-red-500/20 text-red-300 text-xs font-bold">SOLD OUT</span>
              )}
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-white">{event.title}</h1>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-white mb-4">About</h2>
            <p className="text-dark-300 leading-relaxed whitespace-pre-line">{event.description}</p>
          </div>

          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-white mb-4">Pricing</h2>
            <div className="space-y-3">
              {categories.map(([catId, cat]) => (
                <div key={catId} className="flex items-center justify-between p-4 rounded-xl bg-dark-800/30 border border-dark-700/50">
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: cat.color }} />
                    <div>
                      <p className="text-white font-medium">{cat.name}</p>
                      <p className="text-dark-400 text-sm">{cat.available} of {cat.total} available</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-bold">₹{cat.price}</p>
                    {cat.available === 0 && (
                      <p className="text-red-400 text-xs font-medium">Sold Out</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="glass-card p-6 sticky top-24">
            <div className="space-y-4 mb-6">
              <div className="flex items-center gap-3 text-dark-300">
                <span className="text-lg">📅</span>
                <div>
                  <p className="text-white font-medium">{formattedDate}</p>
                  <p className="text-dark-400 text-sm">{formattedTime}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-dark-300">
                <span className="text-lg">📍</span>
                <div>
                  <p className="text-white font-medium">{event.venue.name}</p>
                  <p className="text-dark-400 text-sm">{event.venue.address}, {event.venue.city}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-dark-300">
                <span className="text-lg">👤</span>
                <p className="text-dark-300">By {event.organiser.name}</p>
              </div>
              <div className="flex items-center gap-3 text-dark-300">
                <span className="text-lg">💺</span>
                <p className={totalAvailable > 0 ? 'text-emerald-400 font-medium' : 'text-red-400 font-medium'}>
                  {totalAvailable > 0 ? `${totalAvailable} seats available` : 'Sold Out'}
                </p>
              </div>
            </div>

            <Link
              href={`/events/${event.id}/seats`}
              className={`btn-primary w-full text-center block !py-3.5 ${isSoldOut ? 'opacity-50 pointer-events-none' : ''}`}
            >
              {isSoldOut ? 'Sold Out' : 'Select Seats →'}
            </Link>

            {isSoldOut && (
              <p className="text-dark-400 text-xs text-center mt-3">
                You can still join the waitlist from the seat selection page.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
