import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { handleApiError, successResponse, NotFoundError } from '@/lib/errors';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        venue: true,
      },
    });

    if (!event) throw new NotFoundError('Event');

    // Get all show seats with their venue seat and category info
    const showSeats = await prisma.showSeat.findMany({
      where: { eventId: id },
      include: {
        venueSeat: true,
        category: true,
      },
      orderBy: [
        { venueSeat: { row: 'asc' } },
        { venueSeat: { number: 'asc' } },
      ],
    });

    // Transform for the seat map
    const seats = showSeats.map((ss) => ({
      id: ss.id,
      row: ss.venueSeat.row,
      number: ss.venueSeat.number,
      label: ss.venueSeat.label,
      status: ss.status,
      categoryId: ss.categoryId,
      categoryName: ss.category.name,
      categoryColor: ss.category.color,
      price: Number(ss.price),
    }));

    // Group by row
    const rows = new Map<string, typeof seats>();
    seats.forEach((seat) => {
      const arr = rows.get(seat.row) || [];
      arr.push(seat);
      rows.set(seat.row, arr);
    });

    // Get categories for legend
    const categories = await prisma.seatCategory.findMany({
      where: {
        id: { in: [...new Set(showSeats.map((s) => s.categoryId))] },
      },
      orderBy: { sortOrder: 'asc' },
    });

    return successResponse({
      eventId: id,
      venue: event.venue,
      seats,
      rows: Object.fromEntries(rows),
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        label: c.label,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
