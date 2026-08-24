'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';

export default function WaitlistPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { addToast } = useToast();

  const [waitlistEntries, setWaitlistEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptingOfferId, setAcceptingOfferId] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    async function loadWaitlists() {
      try {
        const res = await fetch('/api/waitlist');
        const data = await res.json();
        if (data.data) {
          setWaitlistEntries(data.data);
        }
      } catch {
        addToast('Failed to load waitlist entries', 'error');
      } finally {
        setLoading(false);
      }
    }

    if (session) {
      loadWaitlists();
    }
  }, [session, status, router, addToast]);

  const handleAcceptOffer = async (offerId: string) => {
    setAcceptingOfferId(offerId);
    try {
      const res = await fetch(`/api/waitlist/offers/${offerId}/accept`, {
        method: 'POST',
      });
      const data = await res.json();

      if (!res.ok) {
        addToast(data.error?.message || 'Offer failed or expired', 'error');
        return;
      }

      addToast('Waitlist offer accepted! Booking created.', 'success');
      router.push(`/booking-success/${data.data.id}`);
    } catch {
      addToast('An error occurred while accepting offer', 'error');
    } finally {
      setAcceptingOfferId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10 space-y-4">
        <div className="skeleton h-10 w-1/3" />
        <div className="skeleton h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">My Waitlists & Offers</h1>
        <p className="text-dark-400 text-sm mt-1">
          Monitor your position in line when sold out event seats become available.
        </p>
      </div>

      {waitlistEntries.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <p className="text-4xl mb-3">📋</p>
          <h3 className="text-white font-bold text-lg">No waitlist entries</h3>
          <p className="text-dark-400 text-sm mt-1">
            When an event category is sold out, you can join the waitlist from the event page.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {waitlistEntries.map((entry) => {
            const pendingOffer = entry.offers?.find((o: any) => o.status === 'PENDING');

            return (
              <div key={entry.id} className="glass-card p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-white font-bold text-lg">{entry.event.title}</h3>
                    <p className="text-dark-400 text-xs mt-0.5">📍 {entry.event.venue.name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs px-2.5 py-1 rounded font-semibold ${
                        entry.status === 'OFFERED'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : entry.status === 'FULFILLED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : entry.status === 'ACTIVE'
                          ? 'bg-primary-500/20 text-primary-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {entry.status === 'ACTIVE' ? `Queue Position #${entry.position}` : entry.status}
                    </span>
                  </div>
                </div>

                {/* Offer pending banner */}
                {pendingOffer && (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div>
                      <p className="text-amber-300 font-bold text-sm">🎉 Seat Offer Received!</p>
                      <p className="text-dark-300 text-xs mt-0.5">
                        Seat <strong>{pendingOffer.showSeat.venueSeat.label}</strong> ({pendingOffer.showSeat.category.name}) — ₹{pendingOffer.showSeat.price}
                      </p>
                      <p className="text-amber-400/80 text-xs mt-1">
                        Offer expires at:{' '}
                        {new Date(pendingOffer.expiresAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>

                    <button
                      onClick={() => handleAcceptOffer(pendingOffer.id)}
                      disabled={acceptingOfferId === pendingOffer.id}
                      className="btn-primary !py-2.5 !px-5 text-sm font-bold w-full sm:w-auto"
                    >
                      {acceptingOfferId === pendingOffer.id ? 'Accepting...' : 'Accept Offer & Book'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
