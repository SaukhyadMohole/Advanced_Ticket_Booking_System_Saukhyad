# System Design Document — Ticket Booking System

## Overview
This document outlines the architecture, concurrency controls, state machines, and business rules governing the Ticket Booking System.

---

## 1. Seat Hold & TTL Mechanism

The system enforces temporary seat holds before checkout to prevent overbooking.

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE
    AVAILABLE --> HELD: acquireHold()
    HELD --> BOOKED: createBooking()
    HELD --> AVAILABLE: releaseHold() / TTL Expiry
    BOOKED --> AVAILABLE: cancelBooking()
```

### Architecture
- **Source of Truth**: Database state in `ShowSeat` (table storing event inventory).
- **Hold Identifier**: Unique UUID `holdToken` generated server-side.
- **Expiry Window**: Configurable TTL (default: 10 minutes).
- **Enforcement**:
  1. Frontend displays visual countdown derived from `holdExpiresAt`.
  2. Backend validates `now < holdExpiresAt` in every transaction.
  3. Background cleanup job (`/api/cron/cleanup`) scans and releases expired holds every 30 seconds.

---

## 2. Concurrency Protection Strategy

To prevent race conditions where Customer A and Customer B simultaneously attempt to hold or book the same seat, database-level pessimistic locking is utilized.

```
BEGIN TRANSACTION (SERIALIZABLE)
  SELECT id, status FROM "ShowSeat" 
  WHERE id IN (seatIds) AND "eventId" = targetEventId 
  FOR UPDATE;

  IF any seat.status != 'AVAILABLE' THEN
    ROLLBACK;
    RAISE SeatUnavailableError;
  END IF;

  UPDATE "ShowSeat" 
  SET status = 'HELD', "heldByUserId" = userId, "holdToken" = token
  WHERE id IN (seatIds);
COMMIT;
```

### Technical Rationale
- **`SELECT ... FOR UPDATE`**: Acquires exclusive row-level locks on requested `ShowSeat` records.
- **Serializability**: Ensures concurrent transactions block until the holding transaction completes or rolls back.
- **Guaranteed Invariant**: Exactly one user can acquire a specific seat in a given time slot. Concurrent requests receive a `409 Conflict` (Seat Unavailable).

---

## 3. Waitlist System & FIFO Automation

When a seat category is sold out, users join a First-In-First-Out (FIFO) waitlist queue.

```mermaid
sequenceDiagram
    participant UserA as Customer A
    participant System as Booking System
    participant DB as PostgreSQL
    participant UserB as Waitlisted Customer B

    UserA->>System: cancelBooking(bookingId)
    System->>DB: UPDATE ShowSeat SET status = AVAILABLE
    System->>DB: SELECT first ACTIVE WaitlistEntry FOR UPDATE
    DB-->>System: WaitlistEntry (UserB, position #1)
    System->>DB: CREATE WaitlistOffer (TTL: 5m) & UPDATE Seat -> HELD
    System->>UserB: Send Email Notification ("Offer Ready")
```

### FIFO Queue Integrity
- `WaitlistEntry` records position order based on `createdAt` timestamp.
- Unique constraint `(userId, eventId, categoryId, status)` prevents duplicate active queue joins by the same customer.

---

## 4. Time-Limited Offer Handling

When a booked seat is cancelled, the system automatically creates a time-limited `WaitlistOffer`.

### Execution Flow
1. **Trigger**: `cancelBooking()` releases seats and immediately executes `processWaitlistForCategory()`.
2. **Offer Creation**:
   - The first eligible customer (position #1) receives a `PENDING` `WaitlistOffer` with `expiresAt = NOW() + WAITLIST_OFFER_TTL`.
   - The seat status is set to `HELD` bound to the waitlisted user.
3. **Offer Acceptance**:
   - Customer accepts before `expiresAt` → `acceptOffer()` creates a `CONFIRMED` booking atomically.
4. **Offer Expiration**:
   - If `NOW() > expiresAt`, the cron cleanup job marks the offer `EXPIRED`, releases the seat, and automatically processes the next position in line.

---

## 5. Architectural Summary
- **Data Integrity**: Enforced via relational foreign keys, unique constraints, and atomic transactions.
- **Real-Time Delivery**: Server-Sent Events (SSE) push live seat status changes to connected browsers.
- **Security**: NextAuth.js v5 JWT sessions with server-side Role-Based Access Control (RBAC).
