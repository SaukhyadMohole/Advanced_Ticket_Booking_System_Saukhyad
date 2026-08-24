import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth-utils';
import prisma from '@/lib/db';
import { handleApiError, successResponse, NotFoundError } from '@/lib/errors';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole('ADMIN');
    const { id } = await params;

    const venue = await prisma.venue.findUnique({
      where: { id },
      include: {
        seats: {
          include: { category: true },
          orderBy: [{ row: 'asc' }, { number: 'asc' }],
        },
      },
    });

    if (!venue) throw new NotFoundError('Venue');
    return successResponse(venue);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole('ADMIN');
    const { id } = await params;
    const body = await req.json();

    const venue = await prisma.venue.findUnique({ where: { id } });
    if (!venue) throw new NotFoundError('Venue');

    const updated = await prisma.venue.update({
      where: { id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.address && { address: body.address }),
        ...(body.city && { city: body.city }),
      },
      include: { _count: { select: { seats: true } } },
    });

    return successResponse(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
