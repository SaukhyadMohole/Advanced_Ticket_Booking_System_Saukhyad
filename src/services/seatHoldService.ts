import prisma from '@/lib/db';
import { config } from '@/lib/config';
import { SeatUnavailableError, HoldExpiredError, NotFoundError, AppError } from '@/lib/errors';
import { v4 as uuidv4 } from 'uuid';
import { Prisma } from '@prisma/client';
import { broadcastSeatUpdate } from '@/lib/realtime';

/**
 * SeatHoldService — handles seat hold acquisition, release, and expiry.
 * 
 * Concurrency protection is enforced via SELECT ... FOR UPDATE within
 * a serializable transaction. Two concurrent requests for the same seat
 * will be serialized at the database level.
 */

/** Acquire a hold on one or more seats for a specific user */
export async function acquireHold(
  userId: string,
  eventId: string,
  seatIds: string[]
): Promise<{ holdToken: string; expiresAt: Date; seats: { id: string; label: string }[] }> {
  const holdToken = uuidv4();
  const expiresAt = new Date(Date.now() + config.seatHoldTTLMinutes * 60 * 1000);

  const result = await prisma.$transaction(
    async (tx) => {
      // 1. Lock the requested seats with FOR UPDATE to prevent concurrent access
      const seats = await tx.$queryRaw<
        Array<{
          id: string;
          status: string;
          eventId: string;
          venueSeatId: string;
        }>
      >(
        Prisma.sql`
          SELECT ss.id, ss.status, ss."eventId", ss."venueSeatId"
          FROM "ShowSeat" ss
          WHERE ss.id IN (${Prisma.join(seatIds)})
            AND ss."eventId" = ${eventId}
          FOR UPDATE
        `
      );

      // 2. Verify all requested seats were found
      if (seats.length !== seatIds.length) {
        throw new NotFoundError('One or more seats');
      }

      // 3. Verify all seats are AVAILABLE
      const unavailable = seats.filter((s) => s.status !== 'AVAILABLE');
      if (unavailable.length > 0) {
        throw new SeatUnavailableError();
      }

      // 4. Release any existing holds by this user for this event
      await tx.showSeat.updateMany({
        where: {
          eventId,
          heldByUserId: userId,
          status: 'HELD',
        },
        data: {
          status: 'AVAILABLE',
          heldByUserId: null,
          holdToken: null,
          holdExpiresAt: null,
        },
      });

      // 5. Apply hold to all seats atomically
      await tx.showSeat.updateMany({
        where: {
          id: { in: seatIds },
          status: 'AVAILABLE',
        },
        data: {
          status: 'HELD',
          heldByUserId: userId,
          holdToken,
          holdExpiresAt: expiresAt,
        },
      });

      // 6. Fetch seat labels for response
      const updatedSeats = await tx.showSeat.findMany({
        where: { id: { in: seatIds } },
        include: { venueSeat: true },
      });

      return updatedSeats.map((s) => ({
        id: s.id,
        label: s.venueSeat.label,
      }));
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 10000,
    }
  );

  // Broadcast seat update to connected clients
  broadcastSeatUpdate(eventId, seatIds, 'HELD');

  return { holdToken, expiresAt, seats: result };
}

/** Release a hold by its token */
export async function releaseHold(holdToken: string, userId: string): Promise<void> {
  const seats = await prisma.showSeat.findMany({
    where: { holdToken, heldByUserId: userId, status: 'HELD' },
  });

  if (seats.length === 0) {
    throw new NotFoundError('Hold');
  }

  const eventId = seats[0].eventId;
  const seatIds = seats.map((s) => s.id);

  await prisma.showSeat.updateMany({
    where: { holdToken },
    data: {
      status: 'AVAILABLE',
      heldByUserId: null,
      holdToken: null,
      holdExpiresAt: null,
    },
  });

  broadcastSeatUpdate(eventId, seatIds, 'AVAILABLE');
}

/** Expire all holds that have passed their TTL */
export async function expireHolds(): Promise<number> {
  const now = new Date();

  // Find expired holds before updating
  const expiredSeats = await prisma.showSeat.findMany({
    where: {
      status: 'HELD',
      holdExpiresAt: { lt: now },
    },
    select: { id: true, eventId: true },
  });

  if (expiredSeats.length === 0) return 0;

  // Release all expired holds
  const result = await prisma.showSeat.updateMany({
    where: {
      status: 'HELD',
      holdExpiresAt: { lt: now },
    },
    data: {
      status: 'AVAILABLE',
      heldByUserId: null,
      holdToken: null,
      holdExpiresAt: null,
    },
  });

  // Group by event and broadcast updates
  const eventSeatMap = new Map<string, string[]>();
  expiredSeats.forEach((s) => {
    const arr = eventSeatMap.get(s.eventId) || [];
    arr.push(s.id);
    eventSeatMap.set(s.eventId, arr);
  });

  eventSeatMap.forEach((seatIds, eventId) => {
    broadcastSeatUpdate(eventId, seatIds, 'AVAILABLE');
  });

  return result.count;
}

/** Verify a hold is valid and belongs to the user */
export async function verifyHold(
  holdToken: string,
  userId: string,
  eventId: string
): Promise<{
  seats: Array<{
    id: string;
    price: Prisma.Decimal;
    label: string;
    categoryName: string;
    categoryId: string;
  }>;
}> {
  const seats = await prisma.showSeat.findMany({
    where: {
      holdToken,
      heldByUserId: userId,
      eventId,
      status: 'HELD',
    },
    include: {
      venueSeat: true,
      category: true,
    },
  });

  if (seats.length === 0) {
    throw new NotFoundError('Hold');
  }

  // Check if hold has expired (server-side verification)
  const now = new Date();
  const expired = seats.some(
    (s) => s.holdExpiresAt && s.holdExpiresAt < now
  );

  if (expired) {
    // Release the expired hold
    await prisma.showSeat.updateMany({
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

  return {
    seats: seats.map((s) => ({
      id: s.id,
      price: s.price,
      label: s.venueSeat.label,
      categoryName: s.category.name,
      categoryId: s.categoryId,
    })),
  };
}
