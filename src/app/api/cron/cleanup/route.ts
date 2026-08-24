import { NextRequest } from 'next/server';
import { config } from '@/lib/config';
import { expireHolds } from '@/services/seatHoldService';
import { expireAllOffers } from '@/services/waitlistService';
import { handleApiError, successResponse, AppError } from '@/lib/errors';

/**
 * Cron endpoint for background cleanup jobs.
 * Protected by a shared secret to prevent unauthorized access.
 * 
 * Can be called by:
 * - External cron service (e.g., cron-job.org, Vercel Cron)
 * - Internal node-cron worker
 * - Manual trigger for testing
 */
export async function POST(req: NextRequest) {
  try {
    // Verify cron secret
    const authHeader = req.headers.get('authorization');
    const cronSecret = authHeader?.replace('Bearer ', '');
    
    if (cronSecret !== config.cronSecret) {
      throw new AppError('Invalid cron secret', 401, 'UNAUTHORIZED');
    }

    const [expiredHolds, expiredOffers] = await Promise.all([
      expireHolds(),
      expireAllOffers(),
    ]);

    console.log(`[CRON] Expired ${expiredHolds} holds, ${expiredOffers} offers`);

    return successResponse({
      expiredHolds,
      expiredOffers,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
