import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth-utils';
import prisma from '@/lib/db';
import { updateEventSchema } from '@/lib/validations';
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
      include: {
        venue: true,
        showSeats: { include: { venueSeat: true, category: true } },
        bookings: {
          where: { status: 'CONFIRMED' },
          include: {
            user: { select: { name: true, email: true } },
            items: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!event) throw new NotFoundError('Event');
    if (event.organiserId !== session.user.id) {
      throw new AppError('Not your event', 403, 'FORBIDDEN');
    }

    return successResponse(event);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole('ORGANISER');
    const { id } = await params;
    const body = await req.json();
    const data = updateEventSchema.parse(body);

    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) throw new NotFoundError('Event');
    if (event.organiserId !== session.user.id) {
      throw new AppError('Not your event', 403, 'FORBIDDEN');
    }

    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.description && { description: data.description }),
        ...(data.type && { type: data.type }),
        ...(data.date && { date: new Date(data.date) }),
        ...(data.endDate && { endDate: new Date(data.endDate) }),
        ...(data.posterUrl !== undefined && { posterUrl: data.posterUrl || null }),
        ...(data.status && { status: data.status }),
      },
      include: { venue: true },
    });

    // Update pricing if provided
    if (data.pricing) {
      for (const p of data.pricing) {
        await prisma.showSeat.updateMany({
          where: { eventId: id, categoryId: p.categoryId },
          data: { price: p.price },
        });
      }
    }

    return successResponse(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
