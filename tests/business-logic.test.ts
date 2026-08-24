import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import prisma from '../src/lib/db';
import { acquireHold, expireHolds, releaseHold } from '../src/services/seatHoldService';
import { createBooking, cancelBooking } from '../src/services/bookingService';
import { joinWaitlist, acceptOffer } from '../src/services/waitlistService';
import bcrypt from 'bcryptjs';

describe('Ticket Booking System — Business Logic & Concurrency Protection', () => {
  let customerAId: string;
  let customerBId: string;
  let eventId: string;
  let venueId: string;
  let categoryId: string;
  let seatId1: string;
  let seatId2: string;

  beforeAll(async () => {
    // Setup test users, venue, category, event & showSeats
    const hash = await bcrypt.hash('Password1', 10);
    const userA = await prisma.user.create({
      data: { email: `testa_${Date.now()}@test.com`, name: 'Test User A', passwordHash: hash, role: 'CUSTOMER' },
    });
    const userB = await prisma.user.create({
      data: { email: `testb_${Date.now()}@test.com`, name: 'Test User B', passwordHash: hash, role: 'CUSTOMER' },
    });
    customerAId = userA.id;
    customerBId = userB.id;

    const category = await prisma.seatCategory.create({
      data: { name: `TestPremium_${Date.now()}`, label: 'Test Premium', color: '#ff0000', sortOrder: 0 },
    });
    categoryId = category.id;

    const venue = await prisma.venue.create({
      data: { name: 'Test Arena', address: '123 Test St', city: 'Testville', totalSeats: 2 },
    });
    venueId = venue.id;

    const vs1 = await prisma.venueSeat.create({
      data: { venueId, categoryId, row: 'Z', number: 1, label: 'Z1' },
    });
    const vs2 = await prisma.venueSeat.create({
      data: { venueId, categoryId, row: 'Z', number: 2, label: 'Z2' },
    });

    const event = await prisma.event.create({
      data: {
        title: 'Test Concurrency Show',
        description: 'Test Event Description',
        type: 'CONCERT',
        organiserId: userA.id,
        venueId,
        date: new Date(Date.now() + 86400000),
        status: 'PUBLISHED',
      },
    });
    eventId = event.id;

    const ss1 = await prisma.showSeat.create({
      data: { eventId, venueSeatId: vs1.id, categoryId, price: 500, status: 'AVAILABLE' },
    });
    const ss2 = await prisma.showSeat.create({
      data: { eventId, venueSeatId: vs2.id, categoryId, price: 500, status: 'AVAILABLE' },
    });
    seatId1 = ss1.id;
    seatId2 = ss2.id;
  });

  afterAll(async () => {
    // Clean up in reverse FK order
    await prisma.waitlistOffer.deleteMany({ where: { eventId } });
    await prisma.waitlistEntry.deleteMany({ where: { eventId } });
    await prisma.bookingItem.deleteMany({ where: { showSeatId: { in: [seatId1, seatId2] } } });
    await prisma.booking.deleteMany({ where: { eventId } });
    await prisma.showSeat.deleteMany({ where: { eventId } });
    await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.venueSeat.deleteMany({ where: { venueId } });
    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.seatCategory.deleteMany({ where: { id: categoryId } });
    await prisma.user.deleteMany({ where: { id: { in: [customerAId, customerBId] } } });
  });

  describe('1. Seat Hold & Concurrency Protection', () => {
    it('should successfully allow User A to acquire a hold on an available seat', async () => {
      const hold = await acquireHold(customerAId, eventId, [seatId1]);
      expect(hold.holdToken).toBeDefined();
      expect(hold.seats).toHaveLength(1);

      const seatInDb = await prisma.showSeat.findUnique({ where: { id: seatId1 } });
      expect(seatInDb?.status).toBe('HELD');
      expect(seatInDb?.heldByUserId).toBe(customerAId);

      // Release for subsequent tests
      await releaseHold(hold.holdToken, customerAId);
    });

    it('CONCURRENCY TEST: Exactly ONE request succeeds when User A & User B hold the same seat simultaneously', async () => {
      // Execute 2 concurrent calls to acquireHold for seatId1
      const promiseA = acquireHold(customerAId, eventId, [seatId1]);
      const promiseB = acquireHold(customerBId, eventId, [seatId1]);

      const results = await Promise.allSettled([promiseA, promiseB]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      // Crucial assertion: EXACTLY 1 succeeds, EXACTLY 1 fails
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      // Verify DB state
      const seat = await prisma.showSeat.findUnique({ where: { id: seatId1 } });
      expect(seat?.status).toBe('HELD');

      // Clean up hold
      if (seat?.holdToken) {
        await prisma.showSeat.update({
          where: { id: seatId1 },
          data: { status: 'AVAILABLE', heldByUserId: null, holdToken: null, holdExpiresAt: null },
        });
      }
    });

    it('should expire stale holds automatically', async () => {
      // Set hold with past expiration timestamp
      await prisma.showSeat.update({
        where: { id: seatId1 },
        data: {
          status: 'HELD',
          heldByUserId: customerAId,
          holdToken: 'test-expired-token-123',
          holdExpiresAt: new Date(Date.now() - 1000), // expired 1s ago
        },
      });

      const count = await expireHolds();
      expect(count).toBeGreaterThanOrEqual(1);

      const seat = await prisma.showSeat.findUnique({ where: { id: seatId1 } });
      expect(seat?.status).toBe('AVAILABLE');
    });
  });

  describe('2. Booking Transaction & Idempotency', () => {
    it('should create booking from valid hold', async () => {
      const hold = await acquireHold(customerAId, eventId, [seatId1]);

      const booking = await createBooking(customerAId, eventId, hold.holdToken);
      expect(booking.reference).toMatch(/^TKT-2026-/);
      expect(booking.totalAmount.toNumber()).toBe(500);

      const seat = await prisma.showSeat.findUnique({ where: { id: seatId1 } });
      expect(seat?.status).toBe('BOOKED');
    });

    it('should enforce idempotency and not create duplicate bookings for the same idempotencyKey', async () => {
      const hold = await acquireHold(customerAId, eventId, [seatId2]);
      const key = `idemp-${Date.now()}`;

      const booking1 = await createBooking(customerAId, eventId, hold.holdToken, key);
      const booking2 = await createBooking(customerAId, eventId, hold.holdToken, key);

      expect(booking1.id).toBe(booking2.id);
      expect(booking1.reference).toBe(booking2.reference);
    });
  });

  describe('3. Waitlist & Offer Expiry', () => {
    it('should prevent duplicate active waitlist joins by the same user for the same event+category', async () => {
      const entryB = await joinWaitlist(customerBId, eventId, categoryId);
      expect(entryB.position).toBe(1);

      await expect(joinWaitlist(customerBId, eventId, categoryId)).rejects.toThrow();
    });

    it('should trigger waitlist offer to Customer B when Customer A cancels booking', async () => {
      // Find booking for User A on seatId1 and cancel it
      const booking = await prisma.booking.findFirst({
        where: { userId: customerAId, eventId, status: 'CONFIRMED' },
      });

      if (booking) {
        // cancelBooking automatically calls processWaitlistForCategory internally
        await cancelBooking(booking.id, customerAId);

        // Retrieve created offer for Customer B (who is #1 on waitlist)
        const offer = await prisma.waitlistOffer.findFirst({
          where: { userId: customerBId, eventId },
        });

        expect(offer).toBeDefined();
        expect(offer?.status).toBe('PENDING');

        // Customer B accepts offer
        if (offer) {
          const newBooking = await acceptOffer(offer.id, customerBId);
          expect(newBooking.reference).toBeDefined();
        }
      }
    });
  });
});
