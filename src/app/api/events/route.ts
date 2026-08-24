import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { eventQuerySchema } from '@/lib/validations';
import { handleApiError, successResponse } from '@/lib/errors';

export async function GET(req: NextRequest) {
  try {
    const searchParams = Object.fromEntries(req.nextUrl.searchParams);
    const query = eventQuerySchema.parse(searchParams);

    const where: Record<string, unknown> = {
      status: 'PUBLISHED',
      date: { gte: new Date() },
    };

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.type) {
      where.type = query.type;
    }

    if (query.venueId) {
      where.venueId = query.venueId;
    }

    if (query.dateFrom || query.dateTo) {
      where.date = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : { gte: new Date() }),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      };
    }

    // Determine sort order
    let orderBy: Record<string, string> = { date: 'asc' };
    if (query.sort === 'date_desc') orderBy = { date: 'desc' };
    if (query.sort === 'title_asc') orderBy = { title: 'asc' };

    const skip = (query.page - 1) * query.limit;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        include: {
          venue: true,
          showSeats: {
            select: {
              status: true,
              price: true,
              categoryId: true,
            },
          },
          _count: {
            select: {
              showSeats: { where: { status: 'AVAILABLE' } },
            },
          },
        },
        orderBy,
        skip,
        take: query.limit,
      }),
      prisma.event.count({ where }),
    ]);

    // Transform events to include pricing info and availability
    const enrichedEvents = events.map((event) => {
      const prices = event.showSeats.map((s) => Number(s.price));
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const totalSeats = event.showSeats.length;
      const availableSeats = event._count.showSeats;

      return {
        id: event.id,
        title: event.title,
        description: event.description.substring(0, 200),
        type: event.type,
        posterUrl: event.posterUrl,
        date: event.date,
        venue: event.venue,
        minPrice,
        totalSeats,
        availableSeats,
        isSoldOut: availableSeats === 0,
        status: event.status,
      };
    });

    return successResponse({
      events: enrichedEvents,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
