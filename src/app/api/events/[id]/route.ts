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
        organiser: {
          select: { name: true },
        },
        showSeats: {
          include: {
            venueSeat: true,
            category: true,
          },
        },
      },
    });

    if (!event) throw new NotFoundError('Event');

    // Group seats by category for pricing display
    const categoryPricing = new Map<
      string,
      { categoryId: string; name: string; color: string; price: number; total: number; available: number }
    >();

    event.showSeats.forEach((seat) => {
      const key = seat.categoryId;
      const existing = categoryPricing.get(key);
      if (existing) {
        existing.total++;
        if (seat.status === 'AVAILABLE') existing.available++;
      } else {
        categoryPricing.set(key, {
          categoryId: seat.categoryId,
          name: seat.category.name,
          color: seat.category.color,
          price: Number(seat.price),
          total: 1,
          available: seat.status === 'AVAILABLE' ? 1 : 0,
        });
      }
    });

    return successResponse({
      id: event.id,
      title: event.title,
      description: event.description,
      type: event.type,
      posterUrl: event.posterUrl,
      date: event.date,
      endDate: event.endDate,
      status: event.status,
      venue: event.venue,
      organiser: event.organiser.name,
      categories: Array.from(categoryPricing.values()),
      totalSeats: event.showSeats.length,
      availableSeats: event.showSeats.filter((s) => s.status === 'AVAILABLE').length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
