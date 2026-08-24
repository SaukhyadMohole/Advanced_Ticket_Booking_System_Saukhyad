'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/ui/Toast';
import { v4 as uuidv4 } from 'uuid';

export const dynamic = 'force-dynamic';

interface SeatItem {
  id: string;
  price: number;
  label: string;
  categoryName: string;
}

interface EventSummary {
  title: string;
  venueName: string;
  date: string;
}

function CheckoutContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToast } = useToast();

  const eventId = searchParams.get('eventId');
  const holdToken = searchParams.get('holdToken');

  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [eventSummary, setEventSummary] = useState<EventSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey] = useState(() => uuidv4());

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (!eventId || !holdToken) {
      addToast('Invalid checkout parameters', 'error');
      router.push('/events');
      return;
    }

    async function loadCheckoutData() {
      try {
        const [eventRes, seatsRes] = await Promise.all([
          fetch(`/api/events/${eventId}`),
          fetch(`/api/events/${eventId}/seats`),
        ]);

        const eventData = await eventRes.json();
        const seatsData = await seatsRes.json();

        if (eventData.data) {
          setEventSummary({
            title: eventData.data.title,
            venueName: eventData.data.venue?.name || '',
            date: eventData.data.date,
          });
        }

        if (seatsData.data?.seats) {
          const userHeldSeats = seatsData.data.seats.filter(
            (s: any) => s.status === 'HELD'
          );
          setSeats(
            userHeldSeats.map((s: any) => ({
              id: s.id,
              price: s.price,
              label: s.label,
              categoryName: s.categoryName,
            }))
          );
        }
      } catch {
        addToast('Failed to load checkout details', 'error');
      } finally {
        setLoading(false);
      }
    }

    loadCheckoutData();
  }, [eventId, holdToken, status, router, addToast]);

  const handleConfirmBooking = async () => {
    if (!eventId || !holdToken || submitting) return;
    setSubmitting(true);

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          holdToken,
          idempotencyKey,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        addToast(data.error?.message || 'Booking failed', 'error');
        if (data.error?.code === 'HOLD_EXPIRED') {
          router.push(`/events/${eventId}/seats`);
        }
        setSubmitting(false);
        return;
      }

      addToast('Booking confirmed successfully!', 'success');
      router.push(`/booking-success/${data.data.id}`);
    } catch {
      addToast('An error occurred while confirming booking', 'error');
      setSubmitting(false);
    }
  };

  const totalAmount = seats.reduce((sum, s) => sum + Number(s.price), 0);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="glass-card p-8 space-y-6">
          <div className="skeleton h-8 w-1/3" />
          <div className="skeleton h-24 w-full" />
          <div className="skeleton h-12 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <Link href={`/events/${eventId}/seats`} className="text-primary-400 text-sm hover:text-primary-300">
          ← Back to Seat Selection
        </Link>
        <h1 className="text-3xl font-bold text-white mt-2">Checkout Summary</h1>
        <p className="text-dark-400 text-sm">Review your ticket details before confirming</p>
      </div>

      <div className="space-y-6">
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white border-b border-dark-800/60 pb-3">
            Event & Customer Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-dark-400 text-xs">Event</p>
              <p className="text-white font-medium text-base">{eventSummary?.title}</p>
            </div>
            <div>
              <p className="text-dark-400 text-xs">Venue</p>
              <p className="text-white font-medium text-base">{eventSummary?.venueName}</p>
            </div>
            <div>
              <p className="text-dark-400 text-xs">Date & Time</p>
              <p className="text-white font-medium">
                {eventSummary?.date
                  ? new Date(eventSummary.date).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  : ''}
              </p>
            </div>
            <div>
              <p className="text-dark-400 text-xs">Customer</p>
              <p className="text-white font-medium">{session?.user?.name} ({session?.user?.email})</p>
            </div>
          </div>
        </div>

        <div className="glass-card p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white border-b border-dark-800/60 pb-3">
            Selected Seats ({seats.length})
          </h2>
          {seats.length === 0 ? (
            <p className="text-dark-400 text-sm">No held seats found. Your hold may have expired.</p>
          ) : (
            <div className="divide-y divide-dark-800/50">
              {seats.map((seat) => (
                <div key={seat.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <span className="text-white font-semibold mr-2">Seat {seat.label}</span>
                    <span className="text-dark-400 text-xs font-medium px-2 py-0.5 rounded bg-dark-800 border border-dark-700">
                      {seat.categoryName}
                    </span>
                  </div>
                  <span className="text-white font-medium">₹{seat.price}</span>
                </div>
              ))}

              <div className="pt-4 flex items-center justify-between text-base font-bold">
                <span className="text-dark-200">Total Payable</span>
                <span className="text-primary-400 text-xl">₹{totalAmount}</span>
              </div>
            </div>
          )}
        </div>

        <div className="glass-card p-6 text-center space-y-4">
          <p className="text-dark-400 text-xs">
            By clicking &quot;Confirm Booking&quot;, server-side price calculation and row-level locking will finalize your reservation.
          </p>
          <button
            onClick={handleConfirmBooking}
            disabled={submitting || seats.length === 0}
            className="btn-primary w-full !py-4 text-base font-bold tracking-wide"
          >
            {submitting ? 'Processing Transaction...' : `Confirm Booking (₹${totalAmount})`}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto p-12 text-center text-dark-400">Loading Checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
