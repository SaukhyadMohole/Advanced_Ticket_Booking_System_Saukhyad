import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth-utils';
import { holdSeatsSchema } from '@/lib/validations';
import { acquireHold } from '@/services/seatHoldService';
import { handleApiError, successResponse } from '@/lib/errors';

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const data = holdSeatsSchema.parse(body);

    const result = await acquireHold(
      session.user.id,
      data.eventId,
      data.seatIds
    );

    return successResponse(result);
  } catch (error) {
    return handleApiError(error);
  }
}
