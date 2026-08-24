import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth-utils';
import prisma from '@/lib/db';
import { createVenueSchema } from '@/lib/validations';
import { handleApiError, successResponse, createdResponse } from '@/lib/errors';

export async function GET() {
  try {
    await requireRole('ADMIN');

    const venues = await prisma.venue.findMany({
      include: {
        _count: { select: { seats: true, events: true } },
      },
      orderBy: { name: 'asc' },
    });

    return successResponse(venues);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole('ADMIN');
    const body = await req.json();
    const data = createVenueSchema.parse(body);

    const venue = await prisma.$transaction(async (tx) => {
      // Create venue
      const newVenue = await tx.venue.create({
        data: {
          name: data.name,
          address: data.address,
          city: data.city,
        },
      });

      // Create seats for each row
      let totalSeats = 0;
      const seatsData = [];

      for (const row of data.rows) {
        for (let i = 1; i <= row.seatsCount; i++) {
          seatsData.push({
            venueId: newVenue.id,
            categoryId: row.categoryId,
            row: row.label,
            number: i,
            label: `${row.label}${i}`,
            sortOrder: totalSeats,
          });
          totalSeats++;
        }
      }

      await tx.venueSeat.createMany({ data: seatsData });

      // Update total seats count
      await tx.venue.update({
        where: { id: newVenue.id },
        data: { totalSeats },
      });

      return newVenue;
    });

    const fullVenue = await prisma.venue.findUnique({
      where: { id: venue.id },
      include: {
        seats: { include: { category: true }, orderBy: [{ row: 'asc' }, { number: 'asc' }] },
        _count: { select: { seats: true } },
      },
    });

    return createdResponse(fullVenue);
  } catch (error) {
    return handleApiError(error);
  }
}
