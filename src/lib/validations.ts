import { z } from 'zod';

// ─── Auth Schemas ────────────────────────────────────────────────────

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  role: z.enum(['CUSTOMER', 'ORGANISER']).default('CUSTOMER'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// ─── Event Schemas ───────────────────────────────────────────────────

export const createEventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  type: z.enum(['MOVIE', 'CONCERT', 'THEATRE', 'COMEDY', 'SPORTS', 'OTHER']),
  venueId: z.string().cuid('Invalid venue ID'),
  date: z.string().datetime('Invalid date format'),
  endDate: z.string().datetime('Invalid date format').optional(),
  posterUrl: z.string().url('Invalid URL').optional().or(z.literal('')),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED']).optional(),
  pricing: z.array(
    z.object({
      categoryId: z.string().cuid('Invalid category ID'),
      price: z.number().positive('Price must be positive'),
    })
  ).min(1, 'At least one pricing category is required'),
});

export const updateEventSchema = createEventSchema.partial();

// ─── Venue Schemas ───────────────────────────────────────────────────

export const createVenueSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(200),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  city: z.string().min(2, 'City must be at least 2 characters'),
  rows: z.array(
    z.object({
      label: z.string().min(1).max(5),
      seatsCount: z.number().int().positive().max(50),
      categoryId: z.string().cuid('Invalid category ID'),
    })
  ).min(1, 'At least one row is required'),
});

export const updateVenueSchema = createVenueSchema.partial();

// ─── Seat Hold Schemas ───────────────────────────────────────────────

export const holdSeatsSchema = z.object({
  eventId: z.string().cuid('Invalid event ID'),
  seatIds: z.array(z.string().cuid('Invalid seat ID')).min(1, 'Select at least one seat').max(10, 'Maximum 10 seats per hold'),
});

export const releaseHoldSchema = z.object({
  holdToken: z.string().uuid('Invalid hold token'),
});

// ─── Booking Schemas ─────────────────────────────────────────────────

export const createBookingSchema = z.object({
  eventId: z.string().cuid('Invalid event ID'),
  holdToken: z.string().uuid('Invalid hold token'),
  idempotencyKey: z.string().uuid('Invalid idempotency key').optional(),
});

export const cancelBookingSchema = z.object({
  bookingId: z.string().cuid('Invalid booking ID'),
});

// ─── Waitlist Schemas ────────────────────────────────────────────────

export const joinWaitlistSchema = z.object({
  eventId: z.string().cuid('Invalid event ID'),
  categoryId: z.string().cuid('Invalid category ID'),
});

export const acceptOfferSchema = z.object({
  offerId: z.string().cuid('Invalid offer ID'),
});

// ─── Seat Category Schemas ───────────────────────────────────────────

export const createCategorySchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color'),
  label: z.string().min(2, 'Label must be at least 2 characters').max(50),
  sortOrder: z.number().int().min(0).default(0),
});

// ─── Query Schemas ───────────────────────────────────────────────────

export const eventQuerySchema = z.object({
  search: z.string().optional(),
  type: z.enum(['MOVIE', 'CONCERT', 'THEATRE', 'COMEDY', 'SPORTS', 'OTHER']).optional(),
  venueId: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  sort: z.enum(['date_asc', 'date_desc', 'title_asc', 'price_asc']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(12),
});

// ─── Type exports ────────────────────────────────────────────────────

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateVenueInput = z.infer<typeof createVenueSchema>;
export type HoldSeatsInput = z.infer<typeof holdSeatsSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;
export type AcceptOfferInput = z.infer<typeof acceptOfferSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type EventQueryInput = z.infer<typeof eventQuerySchema>;
