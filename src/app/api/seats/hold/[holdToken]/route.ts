import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth-utils';
import { releaseHold } from '@/services/seatHoldService';
import { handleApiError, successResponse } from '@/lib/errors';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ holdToken: string }> }
) {
  try {
    const session = await requireAuth();
    const { holdToken } = await params;

    await releaseHold(holdToken, session.user.id);
    return successResponse({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
