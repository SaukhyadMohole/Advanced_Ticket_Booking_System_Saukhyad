import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth-utils';
import { joinWaitlistSchema } from '@/lib/validations';
import * as waitlistService from '@/services/waitlistService';
import { handleApiError, successResponse, createdResponse } from '@/lib/errors';

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const data = joinWaitlistSchema.parse(body);

    const entry = await waitlistService.joinWaitlist(
      session.user.id,
      data.eventId,
      data.categoryId
    );

    return createdResponse(entry);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const entries = await waitlistService.getUserWaitlistEntries(session.user.id);

    return successResponse(entries);
  } catch (error) {
    return handleApiError(error);
  }
}
