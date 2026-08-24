'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/ui/Toast';

interface Seat {
  id: string;
  row: string;
  number: number;
  label: string;
  status: 'AVAILABLE' | 'HELD' | 'BOOKED';
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  price: number;
}

interface Category {
  id: string;
  name: string;
  color: string;
  label: string;
}

export default function SeatSelectionPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const params = useParams();
  const { addToast } = useToast();
  const eventId = params.id as string;

  const [seats, setSeats] = useState<Seat[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<Seat[]>([]);
  const [loading, setLoading] = useState(true);
  const [holdToken, setHoldToken] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState<string>('');
  const [holding, setHolding] = useState(false);
  const [eventInfo, setEventInfo] = useState<{ title?: string; venue?: string; date?: string } | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval>>(null);

  // Fetch seats
  const fetchSeats = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${eventId}/seats`);
      const data = await res.json();
      if (data.data) {
        setSeats(data.data.seats || []);
        setCategories(data.data.categories || []);
        if (data.data.venue) {
          setEventInfo({ venue: data.data.venue.name });
        }
      }
    } catch {
      addToast('Failed to load seats', 'error');
    } finally {
      setLoading(false);
    }
  }, [eventId, addToast]);

  // Fetch event info
  useEffect(() => {
    fetch(`/api/events/${eventId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.data) {
          setEventInfo({
            title: data.data.title,
            venue: data.data.venue?.name,
            date: data.data.date,
          });
        }
      })
      .catch(() => {});
  }, [eventId]);

  // Initial fetch
  useEffect(() => {
    fetchSeats();
  }, [fetchSeats]);

  // SSE for real-time updates
  useEffect(() => {
    const es = new EventSource(`/api/events/${eventId}/seats/stream`);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'seat-update') {
          setSeats((prev) =>
            prev.map((s) =>
              data.seatIds.includes(s.id) ? { ...s, status: data.status } : s
            )
          );
          // Remove from selection if seat becomes unavailable
          setSelectedSeats((prev) =>
            prev.filter((s) => !data.seatIds.includes(s.id) || data.status === 'AVAILABLE')
          );
        }
      } catch {}
    };

    es.onerror = () => {
      // Fallback to polling
      es.close();
      const poll = setInterval(() => fetchSeats(), 5000);
      return () => clearInterval(poll);
    };

    return () => es.close();
  }, [eventId, fetchSeats]);

  // Countdown timer
  useEffect(() => {
    if (!holdExpiresAt) {
      setCountdown('');
      return;
    }

    const update = () => {
      const diff = holdExpiresAt.getTime() - Date.now();
      if (diff <= 0) {
        setCountdown('00:00');
        setHoldToken(null);
        setHoldExpiresAt(null);
        setSelectedSeats([]);
        addToast('Your seat hold has expired', 'warning');
        fetchSeats();
        if (countdownRef.current) clearInterval(countdownRef.current);
        return;
      }
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown(`${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    };

    update();
    countdownRef.current = setInterval(update, 1000);
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [holdExpiresAt, addToast, fetchSeats]);

  // Seat click
  const toggleSeat = (seat: Seat) => {
    if (seat.status !== 'AVAILABLE' || holdToken) return;

    setSelectedSeats((prev) => {
      const exists = prev.find((s) => s.id === seat.id);
      if (exists) return prev.filter((s) => s.id !== seat.id);
      if (prev.length >= 10) {
        addToast('Maximum 10 seats per booking', 'warning');
        return prev;
      }
      return [...prev, seat];
    });
  };

  // Hold seats
  const holdSeats = async () => {
    if (!session) {
      router.push('/login');
      return;
    }
    if (selectedSeats.length === 0) return;
    setHolding(true);

    try {
      const res = await fetch('/api/seats/hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          seatIds: selectedSeats.map((s) => s.id),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        addToast(data.error?.message || 'Failed to hold seats', 'error');
        fetchSeats();
        setSelectedSeats([]);
        return;
      }

      setHoldToken(data.data.holdToken);
      setHoldExpiresAt(new Date(data.data.expiresAt));
      addToast(`${selectedSeats.length} seat(s) held! Complete checkout before time runs out.`, 'success');
    } catch {
      addToast('Failed to hold seats', 'error');
    } finally {
      setHolding(false);
    }
  };

  // Release hold
  const releaseHoldAction = async () => {
    if (!holdToken) return;
    try {
      await fetch(`/api/seats/hold/${holdToken}`, { method: 'DELETE' });
    } catch {}
    setHoldToken(null);
    setHoldExpiresAt(null);
    setSelectedSeats([]);
    fetchSeats();
    addToast('Seats released', 'info');
  };

  // Group by rows
  const rows = new Map<string, Seat[]>();
  seats.forEach((s) => {
    const arr = rows.get(s.row) || [];
    arr.push(s);
    rows.set(s.row, arr);
  });

  const totalPrice = selectedSeats.reduce((sum, s) => sum + s.price, 0);

  const isUrgent = holdExpiresAt && (holdExpiresAt.getTime() - Date.now()) < 120000;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="mb-6">
        <Link href={`/events/${eventId}`} className="text-primary-400 text-sm hover:text-primary-300 mb-2 inline-block">
          ← Back to Event
        </Link>
        <h1 className="text-2xl font-bold text-white">
          {eventInfo?.title || 'Select Seats'}
        </h1>
        <div className="flex items-center gap-4 text-dark-400 text-sm mt-1">
          {eventInfo?.venue && <span>📍 {eventInfo.venue}</span>}
          {eventInfo?.date && (
            <span>📅 {new Date(eventInfo.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Seat Map */}
        <div className="xl:col-span-3">
          <div className="glass-card p-6 overflow-x-auto">
            {/* Screen */}
            <div className="text-center mb-2">
              <p className="text-dark-500 text-xs uppercase tracking-widest mb-3">Screen / Stage</p>
              <div className="screen" />
            </div>

            {/* Seats */}
            {loading ? (
              <div className="space-y-4 py-8">
                {[...Array(7)].map((_, i) => (
                  <div key={i} className="flex items-center justify-center gap-2">
                    <div className="skeleton w-8 h-4" />
                    {[...Array(12)].map((_, j) => (
                      <div key={j} className="skeleton w-9 h-9 !rounded-lg" />
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3 min-w-fit">
                {Array.from(rows.entries()).map(([rowLabel, rowSeats]) => (
                  <div key={rowLabel} className="flex items-center justify-center gap-1.5">
                    <span className="w-8 text-dark-500 text-xs font-mono text-right">{rowLabel}</span>
                    {rowSeats
                      .sort((a, b) => a.number - b.number)
                      .map((seat) => {
                        const isSelected = selectedSeats.some((s) => s.id === seat.id);
                        let className = 'seat ';

                        if (isSelected) {
                          className += 'seat-selected';
                        } else if (seat.status === 'AVAILABLE') {
                          className += 'seat-available';
                        } else if (seat.status === 'HELD') {
                          className += 'seat-held';
                        } else {
                          className += 'seat-booked';
                        }

                        return (
                          <button
                            key={seat.id}
                            className={className}
                            onClick={() => toggleSeat(seat)}
                            disabled={seat.status !== 'AVAILABLE' && !isSelected}
                            aria-label={`Seat ${seat.label}, ${seat.categoryName}, ₹${seat.price}, ${isSelected ? 'Selected' : seat.status.toLowerCase()}`}
                            title={`${seat.label} — ${seat.categoryName} — ₹${seat.price}`}
                            style={isSelected ? {} : seat.status === 'AVAILABLE' ? { borderColor: seat.categoryColor + '60', color: seat.categoryColor } : {}}
                          >
                            {seat.number}
                          </button>
                        );
                      })}
                    <span className="w-8 text-dark-500 text-xs font-mono">{rowLabel}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-center gap-6 mt-8 pt-6 border-t border-dark-800/50">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded seat-available" />
                <span className="text-dark-400 text-xs">Available</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded seat-selected" />
                <span className="text-dark-400 text-xs">Selected</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded seat-held" />
                <span className="text-dark-400 text-xs">Held</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded seat-booked" />
                <span className="text-dark-400 text-xs">Booked</span>
              </div>
              <span className="text-dark-600">|</span>
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="text-dark-400 text-xs">{cat.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="xl:col-span-1">
          <div className="glass-card p-5 sticky top-24 space-y-5">
            {/* Hold countdown */}
            {holdToken && countdown && (
              <div className={`p-4 rounded-xl text-center ${isUrgent ? 'bg-red-500/10 border border-red-500/30 countdown-urgent' : 'bg-amber-500/10 border border-amber-500/30'}`}>
                <p className="text-xs text-dark-400 mb-1">Seats reserved for</p>
                <p className={`text-3xl font-mono font-bold ${isUrgent ? 'text-red-400' : 'text-amber-400'}`}>
                  {countdown}
                </p>
              </div>
            )}

            {/* Selected seats */}
            <div>
              <h3 className="text-white font-semibold text-sm mb-3">
                Selected Seats ({selectedSeats.length})
              </h3>
              {selectedSeats.length === 0 ? (
                <p className="text-dark-500 text-sm">Click on available seats to select them</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedSeats.map((s) => (
                    <div key={s.id} className="flex items-center justify-between p-2.5 rounded-lg bg-dark-800/50 text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.categoryColor }} />
                        <span className="text-white font-medium">{s.label}</span>
                        <span className="text-dark-500 text-xs">{s.categoryName}</span>
                      </div>
                      <span className="text-dark-200">₹{s.price}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Total */}
            {selectedSeats.length > 0 && (
              <div className="pt-4 border-t border-dark-800/50">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-dark-400">Total</span>
                  <span className="text-white text-xl font-bold">₹{totalPrice}</span>
                </div>

                {!holdToken ? (
                  <button
                    onClick={holdSeats}
                    disabled={holding}
                    className="btn-primary w-full text-center !py-3"
                  >
                    {holding ? 'Holding Seats...' : `Hold ${selectedSeats.length} Seat(s)`}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <Link
                      href={`/checkout?eventId=${eventId}&holdToken=${holdToken}`}
                      className="btn-primary w-full text-center !py-3 block"
                    >
                      Proceed to Checkout →
                    </Link>
                    <button
                      onClick={releaseHoldAction}
                      className="w-full py-2.5 rounded-xl border border-dark-700 text-dark-300 hover:text-red-400 hover:border-red-500/30 transition-all text-sm"
                    >
                      Release Seats
                    </button>
                  </div>
                )}
              </div>
            )}

            {!session && selectedSeats.length > 0 && (
              <p className="text-amber-400 text-xs text-center">
                You need to sign in to hold seats
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
