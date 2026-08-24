import prisma from '@/lib/db';
import { config } from '@/lib/config';
import {
  ConflictError,
  NotFoundError,
  OfferExpiredError,
  AppError,
} from '@/lib/errors';
import { Prisma } from '@prisma/client';
import { broadcastSeatUpdate } from '@/lib/realtime';
import * as emailService from '@/services/emailService';

/**
 * WaitlistService — handles FIFO waitlist queue, automatic offer creation
 * on cancellation, time-limited offer acceptance, and offer expiry.
 */

/** Join the waitlist for a specific event + seat category */
export async function joinWaitlist(
  userId: string,
  eventId: string,
  categoryId: string
) {
  // Verify event exists
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw new NotFoundError('Event');

  // Check for duplicate active entry
  const existing = await prisma.waitlistEntry.findFirst({
    where: {
      userId,
      eventId,
      categoryId,
      status: 'ACTIVE',
    },
  });
  if (existing) {
    throw new ConflictError('You are already on the waitlist for this category');
  }

  // Get next position number
  const lastEntry = await prisma.waitlistEntry.findFirst({
    where: { eventId, categoryId },
    orderBy: { position: 'desc' },
  });
  const position = (lastEntry?.position ?? 0) + 1;

  const entry = await prisma.waitlistEntry.create({
    data: {
      userId,
      eventId,
      categoryId,
      position,
      status: 'ACTIVE',
    },
  });

  return entry;
}

/** Process waitlist when a seat becomes available (called after cancellation) */
export async function processWaitlistForCategory(
  eventId: string,
  categoryId: string
) {
  // Find the first active waitlist entry for this event + category
  const nextEntry = await prisma.waitlistEntry.findFirst({
    where: {
      eventId,
      categoryId,
      status: 'ACTIVE',
    },
    orderBy: { position: 'asc' },
    include: { user: true },
  });

  if (!nextEntry) return null; // No one waiting

  // Find an available seat in this category
  const availableSeat = await prisma.showSeat.findFirst({
    where: {
      eventId,
      categoryId,
      status: 'AVAILABLE',
    },
    include: {
      venueSeat: true,
      category: true,
    },
  });

  if (!availableSeat) return null; // No seats available

  const expiresAt = new Date(
    Date.now() + config.waitlistOfferTTLMinutes * 60 * 1000
  );

  // Create offer in a transaction
  const offer = await prisma.$transaction(
    async (tx) => {
      // Lock the seat
      await tx.$queryRaw(
        Prisma.sql`
          SELECT id FROM "ShowSeat"
          WHERE id = ${availableSeat.id} AND status = 'AVAILABLE'
          FOR UPDATE
        `
      );

      // Re-verify seat is available after lock
      const seat = await tx.showSeat.findUnique({
        where: { id: availableSeat.id },
      });

      if (!seat || seat.status !== 'AVAILABLE') return null;

      // Hold the seat for the waitlist offer
      await tx.showSeat.update({
        where: { id: availableSeat.id },
        data: {
          status: 'HELD',
          heldByUserId: nextEntry.userId,
        },
      });

      // Update waitlist entry status
      await tx.waitlistEntry.update({
        where: { id: nextEntry.id },
        data: { status: 'OFFERED' },
      });

      // Create the offer
      return tx.waitlistOffer.create({
        data: {
          waitlistEntryId: nextEntry.id,
          showSeatId: availableSeat.id,
          userId: nextEntry.userId,
          eventId,
          status: 'PENDING',
          expiresAt,
        },
        include: {
          showSeat: { include: { venueSeat: true, category: true } },
          event: { include: { venue: true } },
        },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );

  if (!offer) return null;

  // Broadcast seat update
  broadcastSeatUpdate(eventId, [availableSeat.id], 'HELD');

  // Send email notification
  try {
    await emailService.sendWaitlistOfferEmail({
      to: nextEntry.user.email,
      userName: nextEntry.user.name,
      eventTitle: offer.event.title,
      venue: offer.event.venue.name,
      date: offer.event.date,
      seatLabel: offer.showSeat.venueSeat.label,
      category: offer.showSeat.category.name,
      price: offer.showSeat.price.toString(),
      expiresAt,
      offerUrl: `${config.appUrl}/waitlist/offers/${offer.id}`,
    });
  } catch (error) {
    console.error('Failed to send waitlist offer email:', error);
  }

  return offer;
}

/** Accept a waitlist offer */
export async function acceptOffer(offerId: string, userId: string) {
  const offer = await prisma.waitlistOffer.findUnique({
    where: { id: offerId },
    include: {
      showSeat: { include: { venueSeat: true, category: true } },
      event: { include: { venue: true } },
      waitlistEntry: true,
    },
  });

  if (!offer) throw new NotFoundError('Offer');
  if (offer.userId !== userId) {
    throw new AppError('This offer is not for you', 403, 'FORBIDDEN');
  }
  if (offer.status !== 'PENDING') {
    throw new ConflictError('This offer is no longer available');
  }

  // Server-side expiry check
  if (new Date() > offer.expiresAt) {
    // Expire the offer
    await expireOffer(offerId);
    throw new OfferExpiredError();
  }

  // Create booking in a transaction
  const booking = await prisma.$transaction(async (tx) => {
    // Update offer status
    await tx.waitlistOffer.update({
      where: { id: offerId },
      data: { status: 'ACCEPTED' },
    });

    // Update waitlist entry
    await tx.waitlistEntry.update({
      where: { id: offer.waitlistEntryId },
      data: { status: 'FULFILLED' },
    });

    // Generate booking reference
    const year = new Date().getFullYear();
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const reference = `TKT-${year}-${code}`;

    // Create booking
    const newBooking = await tx.booking.create({
      data: {
        reference,
        userId,
        eventId: offer.eventId,
        totalAmount: offer.showSeat.price,
        status: 'CONFIRMED',
        items: {
          create: {
            showSeatId: offer.showSeatId,
            price: offer.showSeat.price,
            seatLabel: offer.showSeat.venueSeat.label,
            categoryName: offer.showSeat.category.name,
          },
        },
      },
    });

    // Update seat: HELD → BOOKED
    await tx.showSeat.update({
      where: { id: offer.showSeatId },
      data: {
        status: 'BOOKED',
        bookingId: newBooking.id,
        holdToken: null,
        holdExpiresAt: null,
      },
    });

    return newBooking;
  });

  broadcastSeatUpdate(offer.eventId, [offer.showSeatId], 'BOOKED');
  return booking;
}

/** Expire a single waitlist offer and advance the queue */
async function expireOffer(offerId: string) {
  const offer = await prisma.waitlistOffer.findUnique({
    where: { id: offerId },
    include: { showSeat: true, waitlistEntry: true },
  });

  if (!offer || offer.status !== 'PENDING') return;

  await prisma.$transaction(async (tx) => {
    // Expire the offer
    await tx.waitlistOffer.update({
      where: { id: offerId },
      data: { status: 'EXPIRED' },
    });

    // Mark waitlist entry as expired
    await tx.waitlistEntry.update({
      where: { id: offer.waitlistEntryId },
      data: { status: 'EXPIRED' },
    });

    // Release the seat
    await tx.showSeat.update({
      where: { id: offer.showSeatId },
      data: {
        status: 'AVAILABLE',
        heldByUserId: null,
        holdToken: null,
        holdExpiresAt: null,
        bookingId: null,
      },
    });
  });

  broadcastSeatUpdate(
    offer.showSeat.eventId,
    [offer.showSeatId],
    'AVAILABLE'
  );

  // Try to offer to the next person in queue
  await processWaitlistForCategory(
    offer.showSeat.eventId,
    offer.showSeat.categoryId
  );
}

/** Expire all pending offers past their deadline (called by cron job) */
export async function expireAllOffers(): Promise<number> {
  const now = new Date();

  const expiredOffers = await prisma.waitlistOffer.findMany({
    where: {
      status: 'PENDING',
      expiresAt: { lt: now },
    },
  });

  for (const offer of expiredOffers) {
    try {
      await expireOffer(offer.id);
    } catch (error) {
      console.error(`Failed to expire offer ${offer.id}:`, error);
    }
  }

  return expiredOffers.length;
}

/** Get user's waitlist entries */
export async function getUserWaitlistEntries(userId: string) {
  return prisma.waitlistEntry.findMany({
    where: { userId },
    include: {
      event: { include: { venue: true } },
      offers: {
        include: {
          showSeat: { include: { venueSeat: true, category: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

/** Cancel a waitlist entry */
export async function cancelWaitlistEntry(entryId: string, userId: string) {
  const entry = await prisma.waitlistEntry.findUnique({
    where: { id: entryId },
  });

  if (!entry) throw new NotFoundError('Waitlist entry');
  if (entry.userId !== userId) {
    throw new AppError('Not your waitlist entry', 403, 'FORBIDDEN');
  }
  if (entry.status !== 'ACTIVE') {
    throw new ConflictError('Waitlist entry cannot be cancelled');
  }

  await prisma.waitlistEntry.update({
    where: { id: entryId },
    data: { status: 'CANCELLED' },
  });

  return { success: true };
}
