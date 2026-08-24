import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth-utils';
import * as bookingService from '@/services/bookingService';
import { handleApiError, successResponse } from '@/lib/errors';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await params;

    const booking = await bookingService.getBookingDetails(id, session.user.id);
    return successResponse(booking);
  } catch (error) {
    return handleApiError(error);
  }
}
