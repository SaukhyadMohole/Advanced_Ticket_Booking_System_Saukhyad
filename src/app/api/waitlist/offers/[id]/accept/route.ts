import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth-utils';
import * as waitlistService from '@/services/waitlistService';
import { handleApiError, successResponse } from '@/lib/errors';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await params;

    const booking = await waitlistService.acceptOffer(id, session.user.id);
    return successResponse(booking);
  } catch (error) {
    return handleApiError(error);
  }
}
