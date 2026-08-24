import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth-utils';
import prisma from '@/lib/db';
import { createEventSchema } from '@/lib/validations';
import { handleApiError, successResponse, createdResponse } from '@/lib/errors';

export async function GET(req: NextRequest) {
  try {
    const session = await requireRole('ORGANISER');

    const events = await prisma.event.findMany({
      where: { organiserId: session.user.id },
      include: {
        venue: true,
        _count: {
          select: {
            bookings: { where: { status: 'CONFIRMED' } },
            showSeats: true,
          },
        },
      },
      orderBy: { date: 'desc' },
    });

    return successResponse(events);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireRole('ORGANISER');
    const body = await req.json();
    const data = createEventSchema.parse(body);

    // Create event and ShowSeats in a transaction
    const event = await prisma.$transaction(async (tx) => {
      // 1. Create the event
      const newEvent = await tx.event.create({
        data: {
          title: data.title,
          description: data.description,
          type: data.type,
          venueId: data.venueId,
          organiserId: session.user.id,
          date: new Date(data.date),
          endDate: data.endDate ? new Date(data.endDate) : null,
          posterUrl: data.posterUrl || null,
          status: data.status || 'PUBLISHED',
        },
      });

      // 2. Get all venue seats
      const venueSeats = await tx.venueSeat.findMany({
        where: { venueId: data.venueId },
      });

      // 3. Create ShowSeat inventory for each venue seat
      const pricingMap = new Map(
        data.pricing.map((p) => [p.categoryId, p.price])
      );

      await tx.showSeat.createMany({
        data: venueSeats.map((vs) => ({
          eventId: newEvent.id,
          venueSeatId: vs.id,
          categoryId: vs.categoryId,
          status: 'AVAILABLE',
          price: pricingMap.get(vs.categoryId) || 0,
        })),
      });

      return newEvent;
    });

    const fullEvent = await prisma.event.findUnique({
      where: { id: event.id },
      include: { venue: true, _count: { select: { showSeats: true } } },
    });

    return createdResponse(fullEvent);
  } catch (error) {
    return handleApiError(error);
  }
}
