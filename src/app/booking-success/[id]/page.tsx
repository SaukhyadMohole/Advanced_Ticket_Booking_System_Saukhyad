import Link from 'next/link';
import prisma from '@/lib/db';
import { notFound } from 'next/navigation';

export default async function BookingSuccessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      event: { include: { venue: true } },
      items: true,
      user: { select: { name: true, email: true } },
    },
  });

  if (!booking) notFound();

  const formattedDate = new Date(booking.event.date).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const formattedTime = new Date(booking.event.date).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-3xl flex items-center justify-center mx-auto mb-4 animate-bounce">
          ✓
        </div>
        <h1 className="text-3xl font-bold text-white">Booking Confirmed!</h1>
        <p className="text-dark-300 text-sm mt-1">
          Your ticket confirmation and QR code have been generated.
        </p>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Ticket Header */}
        <div className="bg-gradient-to-r from-primary-700 to-purple-800 p-6 text-white text-center">
          <p className="text-xs uppercase tracking-widest opacity-80">BOOKING REFERENCE</p>
          <p className="text-3xl font-mono font-bold tracking-wider mt-1">{booking.reference}</p>
        </div>

        {/* Ticket Body */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-dark-800/80">
            <div>
              <p className="text-dark-400 text-xs uppercase">Event</p>
              <p className="text-white font-bold text-lg mt-0.5">{booking.event.title}</p>
            </div>
            <div>
              <p className="text-dark-400 text-xs uppercase">Venue</p>
              <p className="text-white font-medium text-base mt-0.5">{booking.event.venue.name}</p>
              <p className="text-dark-400 text-xs">{booking.event.venue.address}, {booking.event.venue.city}</p>
            </div>
            <div>
              <p className="text-dark-400 text-xs uppercase">Date & Time</p>
              <p className="text-white font-medium text-sm mt-0.5">{formattedDate}</p>
              <p className="text-dark-300 text-xs">{formattedTime}</p>
            </div>
            <div>
              <p className="text-dark-400 text-xs uppercase">Customer</p>
              <p className="text-white font-medium text-sm mt-0.5">{booking.user.name}</p>
              <p className="text-dark-400 text-xs">{booking.user.email}</p>
            </div>
          </div>

          {/* Seats Summary */}
          <div>
            <p className="text-dark-400 text-xs uppercase mb-3">Reserved Seats</p>
            <div className="flex flex-wrap gap-2">
              {booking.items.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-1.5 rounded-lg bg-dark-800 border border-dark-700 text-sm flex items-center gap-2"
                >
                  <span className="text-white font-bold">{item.seatLabel}</span>
                  <span className="text-dark-400 text-xs">({item.categoryName})</span>
                  <span className="text-primary-400 font-semibold text-xs">₹{item.price.toString()}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Total */}
          <div className="flex items-center justify-between pt-4 border-t border-dark-800/80">
            <span className="text-dark-300 font-medium">Total Paid</span>
            <span className="text-primary-400 text-2xl font-bold">₹{booking.totalAmount.toString()}</span>
          </div>

          {/* QR Code Section */}
          {booking.qrData && (
            <div className="pt-6 border-t border-dark-800/80 text-center">
              <p className="text-dark-400 text-xs mb-3">PRESENT THIS QR CODE AT VENUE ENTRANCE</p>
              <div className="inline-block p-4 bg-white rounded-2xl shadow-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={booking.qrData} alt="Ticket QR Code" className="w-48 h-48 mx-auto" />
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="p-6 bg-dark-900/50 border-t border-dark-800/80 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/bookings"
            className="btn-primary text-center !py-3 !px-6 text-sm"
          >
            View Booking History
          </Link>
          <Link
            href="/events"
            className="px-6 py-3 rounded-xl border border-dark-700 text-dark-300 hover:text-white hover:border-dark-600 transition-all text-sm font-medium text-center"
          >
            Explore More Events
          </Link>
        </div>
      </div>
    </div>
  );
}
