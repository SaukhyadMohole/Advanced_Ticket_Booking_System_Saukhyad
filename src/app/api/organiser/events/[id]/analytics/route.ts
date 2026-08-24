import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth-utils';
import prisma from '@/lib/db';
import { handleApiError, successResponse, NotFoundError, AppError } from '@/lib/errors';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole('ORGANISER');
    const { id } = await params;

    const event = await prisma.event.findUnique({
      where: { id },
      include: { venue: true },
    });

    if (!event) throw new NotFoundError('Event');
    if (event.organiserId !== session.user.id) {
      throw new AppError('Not your event', 403, 'FORBIDDEN');
    }

    // Get bookings for analytics
    const bookings = await prisma.booking.findMany({
      where: { eventId: id, status: 'CONFIRMED' },
      include: { items: true },
    });

    // Revenue calculation
    const totalRevenue = bookings.reduce(
      (sum, b) => sum + Number(b.totalAmount),
      0
    );

    // Seats analytics
    const showSeats = await prisma.showSeat.findMany({
      where: { eventId: id },
      include: { category: true },
    });

    const seatsByCategory = new Map<
      string,
      { name: string; total: number; booked: number; held: number; available: number; revenue: number }
    >();

    showSeats.forEach((s) => {
      const cat = seatsByCategory.get(s.categoryId) || {
        name: s.category.name,
        total: 0,
        booked: 0,
        held: 0,
        available: 0,
        revenue: 0,
      };
      cat.total++;
      if (s.status === 'BOOKED') {
        cat.booked++;
        cat.revenue += Number(s.price);
      } else if (s.status === 'HELD') {
        cat.held++;
      } else {
        cat.available++;
      }
      seatsByCategory.set(s.categoryId, cat);
    });

    // Daily booking trend (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const dailyBookings = await prisma.booking.groupBy({
      by: ['createdAt'],
      where: {
        eventId: id,
        status: 'CONFIRMED',
        createdAt: { gte: thirtyDaysAgo },
      },
      _count: true,
      _sum: { totalAmount: true },
    });

    return successResponse({
      event: {
        id: event.id,
        title: event.title,
        date: event.date,
        venue: event.venue.name,
      },
      summary: {
        totalBookings: bookings.length,
        totalRevenue,
        totalSeats: showSeats.length,
        bookedSeats: showSeats.filter((s) => s.status === 'BOOKED').length,
        availableSeats: showSeats.filter((s) => s.status === 'AVAILABLE').length,
        occupancyRate: showSeats.length > 0
          ? Math.round((showSeats.filter((s) => s.status === 'BOOKED').length / showSeats.length) * 100)
          : 0,
      },
      categories: Array.from(seatsByCategory.values()),
      recentBookings: bookings.slice(0, 10).map((b) => ({
        id: b.id,
        reference: b.reference,
        amount: Number(b.totalAmount),
        seats: b.items.map((i) => i.seatLabel).join(', '),
        date: b.createdAt,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
