import Link from 'next/link';
import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();

  if (!session?.user) {
    notFound();
  }

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      event: { include: { venue: true } },
      items: { include: { showSeat: { include: { category: true } } } },
      user: { select: { name: true, email: true } },
    },
  });

  if (!booking || booking.userId !== session.user.id) {
    notFound();
  }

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
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <Link href="/bookings" className="text-primary-400 text-sm hover:text-primary-300">
          ← Back to My Bookings
        </Link>
        <h1 className="text-3xl font-bold text-white mt-2">Ticket Details</h1>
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
              <p className="text-dark-400 text-xs uppercase">Status</p>
              <span
                className={`inline-block mt-1 text-xs px-2.5 py-0.5 rounded font-semibold ${
                  booking.status === 'CONFIRMED'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-red-500/20 text-red-300 border border-red-500/30'
                }`}
              >
                {booking.status}
              </span>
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
          {booking.status === 'CONFIRMED' && booking.qrData && (
            <div className="pt-6 border-t border-dark-800/80 text-center">
              <p className="text-dark-400 text-xs mb-3">PRESENT THIS QR CODE AT VENUE ENTRANCE</p>
              <div className="inline-block p-4 bg-white rounded-2xl shadow-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={booking.qrData} alt="Ticket QR Code" className="w-48 h-48 mx-auto" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
