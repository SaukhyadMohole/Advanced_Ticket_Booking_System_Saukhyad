import prisma from '@/lib/db';
import { Prisma } from '@prisma/client';
import {
  NotFoundError,
  HoldExpiredError,
  ConflictError,
  AppError,
} from '@/lib/errors';
import { broadcastSeatUpdate } from '@/lib/realtime';
import { processWaitlistForCategory } from '@/services/waitlistService';
import * as qrService from '@/services/qrService';

/**
 * BookingService — handles transactional booking creation, cancellation,
 * and booking reference generation.
 */

/** Generate a unique human-readable booking reference */
function generateBookingReference(): string {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // exclude confusing chars
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `TKT-${year}-${code}`;
}

/** Create a booking from held seats — fully transactional */
export async function createBooking(
  userId: string,
  eventId: string,
  holdToken: string,
  idempotencyKey?: string
) {
  // Check idempotency first (prevent duplicate bookings from double-clicks)
  if (idempotencyKey) {
    const existing = await prisma.booking.findUnique({
      where: { idempotencyKey },
      include: {
        items: true,
        event: { include: { venue: true } },
      },
    });
    if (existing) return existing;
  }

  const booking = await prisma.$transaction(
    async (tx) => {
      // 1. Find and lock the held seats
      const heldSeats = await tx.$queryRaw<
        Array<{
          id: string;
          status: string;
          price: Prisma.Decimal;
          heldByUserId: string | null;
          holdToken: string | null;
          holdExpiresAt: Date | null;
          eventId: string;
          categoryId: string;
        }>
      >(
        Prisma.sql`
          SELECT ss.id, ss.status, ss.price, ss."heldByUserId", 
                 ss."holdToken", ss."holdExpiresAt", ss."eventId", ss."categoryId"
          FROM "ShowSeat" ss
          WHERE ss."holdToken" = ${holdToken}
            AND ss."eventId" = ${eventId}
          FOR UPDATE
        `
      );

      if (heldSeats.length === 0) {
        throw new NotFoundError('Hold');
      }

      // 2. Verify hold belongs to this user
      const invalidOwner = heldSeats.some(
        (s) => s.heldByUserId !== userId
      );
      if (invalidOwner) {
        throw new AppError('These seats are not held by you', 403, 'FORBIDDEN');
      }

      // 3. Verify all seats are still HELD
      const notHeld = heldSeats.some((s) => s.status !== 'HELD');
      if (notHeld) {
        throw new AppError('One or more seats are no longer held', 409, 'SEAT_NOT_HELD');
      }

      // 4. Verify hold hasn't expired (server-side check)
      const now = new Date();
      const expired = heldSeats.some(
        (s) => s.holdExpiresAt && s.holdExpiresAt < now
      );
      if (expired) {
        // Release expired holds
        await tx.showSeat.updateMany({
          where: { holdToken },
          data: {
            status: 'AVAILABLE',
            heldByUserId: null,
            holdToken: null,
            holdExpiresAt: null,
          },
        });
        throw new HoldExpiredError();
      }

      // 5. Calculate total from DATABASE prices (never trust frontend)
      const totalAmount = heldSeats.reduce(
        (sum, s) => sum.add(s.price),
        new Prisma.Decimal(0)
      );

      // 6. Generate unique booking reference
      let reference = generateBookingReference();
      let attempts = 0;
      while (attempts < 5) {
        const exists = await tx.booking.findUnique({ where: { reference } });
        if (!exists) break;
        reference = generateBookingReference();
        attempts++;
      }

      // 7. Get seat details for booking items
      const seatDetails = await tx.showSeat.findMany({
        where: { holdToken },
        include: { venueSeat: true, category: true },
      });

      // 8. Create booking
      const newBooking = await tx.booking.create({
        data: {
          reference,
          userId,
          eventId,
          totalAmount,
          status: 'CONFIRMED',
          idempotencyKey: idempotencyKey || undefined,
          items: {
            create: seatDetails.map((s) => ({
              showSeatId: s.id,
              price: s.price,
              seatLabel: s.venueSeat.label,
              categoryName: s.category.name,
            })),
          },
        },
        include: { items: true },
      });

      // 9. Update ShowSeats: HELD → BOOKED
      await tx.showSeat.updateMany({
        where: { holdToken },
        data: {
          status: 'BOOKED',
          bookingId: newBooking.id,
          holdToken: null,
          holdExpiresAt: null,
        },
      });

      return newBooking;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 15000,
    }
  );

  // 10. Generate QR code (outside transaction for performance)
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { venue: true },
  });

  const qrData = await qrService.generateQRData({
    reference: booking.reference,
    event: event?.title || '',
    venue: event?.venue.name || '',
    date: event?.date.toISOString() || '',
    seats: booking.items.map((i) => i.seatLabel),
  });

  await prisma.booking.update({
    where: { id: booking.id },
    data: { qrData },
  });

  // Broadcast seat updates
  const seatIds = booking.items.map((i) => i.showSeatId);
  broadcastSeatUpdate(eventId, seatIds, 'BOOKED');

  return {
    ...booking,
    qrData,
    event,
  };
}

/** Cancel a booking and release seats */
export async function cancelBooking(bookingId: string, userId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      items: true,
      event: true,
    },
  });

  if (!booking) throw new NotFoundError('Booking');
  if (booking.userId !== userId) {
    throw new AppError('You cannot cancel this booking', 403, 'FORBIDDEN');
  }
  if (booking.status === 'CANCELLED') {
    throw new ConflictError('Booking is already cancelled');
  }

  // Check if event is in the future
  if (booking.event.date < new Date()) {
    throw new AppError('Cannot cancel a past event booking', 400, 'PAST_EVENT');
  }

  const seatIds = booking.items.map((i) => i.showSeatId);

  // Find categoryIds for affected seats
  const affectedSeats = await prisma.showSeat.findMany({
    where: { id: { in: seatIds } },
    select: { categoryId: true },
  });

  await prisma.$transaction(async (tx) => {
    // 1. Cancel the booking
    await tx.booking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' },
    });

    // 2. Release the seats
    await tx.showSeat.updateMany({
      where: { id: { in: seatIds } },
      data: {
        status: 'AVAILABLE',
        bookingId: null,
        heldByUserId: null,
        holdToken: null,
        holdExpiresAt: null,
      },
    });
  });

  // 3. Broadcast updates
  broadcastSeatUpdate(booking.eventId, seatIds, 'AVAILABLE');

  // 4. Process waitlist for each affected category
  const categoryIds = [...new Set(affectedSeats.map((s) => s.categoryId))];
  for (const categoryId of categoryIds) {
    try {
      await processWaitlistForCategory(booking.eventId, categoryId);
    } catch (error) {
      console.error('Waitlist processing error:', error);
    }
  }

  return { success: true };
}

/** Get a user's bookings */
export async function getUserBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    include: {
      event: { include: { venue: true } },
      items: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}

/** Get a specific booking with full details */
export async function getBookingDetails(bookingId: string, userId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      event: { include: { venue: true } },
      items: { include: { showSeat: { include: { venueSeat: true, category: true } } } },
      user: { select: { name: true, email: true } },
    },
  });

  if (!booking) throw new NotFoundError('Booking');
  if (booking.userId !== userId) {
    throw new AppError('You cannot view this booking', 403, 'FORBIDDEN');
  }

  return booking;
}
