/** Application configuration — single source of truth for configurable values */

export const config = {
  /** Seat hold TTL in minutes */
  seatHoldTTLMinutes: parseInt(process.env.SEAT_HOLD_TTL_MINUTES || '10', 10),
  
  /** Waitlist offer TTL in minutes */
  waitlistOfferTTLMinutes: parseInt(process.env.WAITLIST_OFFER_TTL_MINUTES || '5', 10),
  
  /** Application name */
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'BookIt',
  
  /** Application URL */
  appUrl: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  
  /** Email sender address */
  emailFrom: process.env.EMAIL_FROM || 'tickets@bookit.dev',
  
  /** Cron job secret */
  cronSecret: process.env.CRON_SECRET || 'dev-cron-secret',
};
