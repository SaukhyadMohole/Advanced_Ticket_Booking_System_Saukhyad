'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/ui/Toast';

interface BookingItem {
  id: string;
  reference: string;
  totalAmount: number;
  status: 'CONFIRMED' | 'CANCELLED';
  createdAt: string;
  event: {
    id: string;
    title: string;
    date: string;
    venue: { name: string; city: string };
  };
  items: Array<{ seatLabel: string; categoryName: string }>;
}

export default function CustomerBookingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { addToast } = useToast();

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    async function loadBookings() {
      try {
        const res = await fetch('/api/bookings');
        const data = await res.json();
        if (data.data) {
          setBookings(data.data);
        }
      } catch (err) {
        addToast('Failed to load bookings', 'error');
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadBookings();
    }
  }, [session, status, router, addToast]);

  const handleCancelBooking = async (bookingId: string) => {
    if (!confirm('Are you sure you want to cancel this booking? The seat will be released to waitlisted customers.')) {
      return;
    }

    setCancellingId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: 'POST',
      });
      const data = await res.json();

      if (!res.ok) {
        addToast(data.error?.message || 'Failed to cancel booking', 'error');
        return;
      }

      addToast('Booking cancelled successfully', 'success');
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: 'CANCELLED' } : b))
      );
    } catch {
      addToast('An error occurred while cancelling booking', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 space-y-4">
        <div className="skeleton h-10 w-1/4" />
        <div className="skeleton h-32 w-full" />
        <div className="skeleton h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">My Bookings</h1>
        <p className="text-dark-400 text-sm mt-1">Manage your event reservations and tickets</p>
      </div>

      {bookings.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-4xl mb-3">🎟️</p>
          <h3 className="text-white font-bold text-lg">No bookings yet</h3>
          <p className="text-dark-400 text-sm mt-1 mb-6">You haven&apos;t booked any tickets yet.</p>
          <Link href="/events" className="btn-primary inline-block text-sm">
            Explore Events →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isPast = new Date(booking.event.date) < new Date();
            const canCancel = booking.status === 'CONFIRMED' && !isPast;

            return (
              <div
                key={booking.id}
                className="glass-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-dark-700 transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-primary-400">
                      {booking.reference}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded font-semibold ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-red-500/20 text-red-300 border border-red-500/30'
                      }`}
                    >
                      {booking.status}
                    </span>
                    {isPast && (
                      <span className="text-xs px-2 py-0.5 rounded bg-dark-800 text-dark-400">
                        Past Event
                      </span>
                    )}
                  </div>

                  <h3 className="text-white font-bold text-lg">{booking.event.title}</h3>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-dark-300">
                    <span>📍 {booking.event.venue.name}, {booking.event.venue.city}</span>
                    <span>
                      📅{' '}
                      {new Date(booking.event.date).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {booking.items.map((item, idx) => (
                      <span
                        key={idx}
                        className="text-xs bg-dark-800/80 border border-dark-700/80 px-2 py-0.5 rounded text-dark-200"
                      >
                        Seat {item.seatLabel} ({item.categoryName})
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col md:items-end gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-dark-800">
                  <div className="text-white font-bold text-xl">₹{booking.totalAmount}</div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/bookings/${booking.id}`}
                      className="px-4 py-2 rounded-xl bg-dark-800 hover:bg-dark-700 border border-dark-700 text-dark-200 hover:text-white text-xs font-semibold transition-all"
                    >
                      View Ticket & QR
                    </Link>
                    {canCancel && (
                      <button
                        onClick={() => handleCancelBooking(booking.id)}
                        disabled={cancellingId === booking.id}
                        className="px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-xs font-semibold transition-all"
                      >
                        {cancellingId === booking.id ? 'Cancelling...' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
