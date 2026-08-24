import { NextRequest } from 'next/server';
import { requireRole } from '@/lib/auth-utils';
import prisma from '@/lib/db';
import { createCategorySchema } from '@/lib/validations';
import { handleApiError, successResponse, createdResponse } from '@/lib/errors';

export async function GET() {
  try {
    await requireRole('ADMIN');

    const categories = await prisma.seatCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { venueSeats: true } } },
    });

    return successResponse(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireRole('ADMIN');
    const body = await req.json();
    const data = createCategorySchema.parse(body);

    const category = await prisma.seatCategory.create({ data });
    return createdResponse(category);
  } catch (error) {
    return handleApiError(error);
  }
}
