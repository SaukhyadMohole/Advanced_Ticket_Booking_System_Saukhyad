# Ticket Booking System — Full-Stack Production Implementation

A complete, high-performance, production-quality **Ticket Booking System for Movies and Concerts** built with Next.js 14 (App Router), TypeScript, PostgreSQL, Prisma ORM, Tailwind CSS, NextAuth.js v5, Server-Sent Events (SSE), and Vitest.

---

## 🌟 Key Highlights & Engineering Features

- **Row-Level Concurrency Protection**: Server-side transactional seat holds using PostgreSQL `SELECT ... FOR UPDATE` under `Serializable` transaction isolation. Prevents double-booking even under concurrent parallel requests.
- **Configurable Seat Hold System (TTL)**: Automatic server-side hold expiry with countdown timers, automatic DB cleanup, and real-time client release.
- **Automated FIFO Waitlist System**: Category-based waitlists with automated offer generation on booking cancellation, time-limited seat offers, and automatic queue advancement on offer expiry.
- **Real-Time Seat Maps**: Visual interactive seat grid updated live via Server-Sent Events (SSE) with short-polling fallback.
- **QR Code & Email Integration**: Server-generated QR tickets (Base64 Data URI) and provider-abstracted HTML email notifications (Resend with console logger fallback).
- **Role-Based Access Control (RBAC)**: Enforced server-side for `CUSTOMER`, `ORGANISER`, and `ADMIN` roles.
- **Idempotent Checkout**: Duplicate submission prevention using server-generated idempotency keys and database-level price validation.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS v4 |
| **Backend** | Next.js API Routes (Node.js runtime) |
| **Database** | PostgreSQL 18 |
| **ORM** | Prisma ORM 6 |
| **Auth** | NextAuth.js v5 (Auth.js) with JWT strategy |
| **Realtime** | Server-Sent Events (SSE) via Node EventEmitter |
| **Validation** | Zod 3 |
| **QR Code** | `qrcode` package |
| **Email** | Resend API / Dev Console Provider |
| **Testing** | Vitest 4 with programmatic concurrency race testing |

---

## 📁 Project Structure

```
TBS/
├── prisma/
│   ├── schema.prisma         # Normalized database models & indexes
│   └── seed.ts               # Database seed script with 6 users & demo events
├── src/
│   ├── app/
│   │   ├── admin/            # Admin venue management & category layout builder
│   │   ├── api/              # 20+ REST API route handlers
│   │   ├── booking-success/  # Booking confirmation & ticket display
│   │   ├── bookings/         # Customer booking history & QR tickets
│   │   ├── checkout/         # Transactional checkout page
│   │   ├── dashboard/        # Customer dashboard
│   │   ├── events/           # Public event search, detail & seat selection
│   │   ├── login/            # Sign in
│   │   ├── organiser/        # Organiser event dashboard & analytics
│   │   ├── register/         # Sign up
│   │   ├── waitlist/         # Active waitlist queue & offer acceptance
│   │   ├── globals.css       # Tailwind CSS & custom design system
│   │   └── layout.tsx        # Root layout with Navbar & Footer
│   ├── components/
│   │   ├── layout/           # Navbar & Footer
│   │   ├── ui/               # Toast notification system
│   │   └── Providers.tsx     # Session & Toast providers
│   ├── lib/
│   │   ├── auth.ts           # NextAuth configuration
│   │   ├── auth-utils.ts     # RBAC server guards
│   │   ├── config.ts         # Centralized environment configs
│   │   ├── db.ts             # Prisma client singleton
│   │   ├── errors.ts         # Standardized API error responses
│   │   ├── realtime.ts       # SSE event emitter broadcast
│   │   └── validations.ts    # Zod schemas
│   └── services/
│       ├── bookingService.ts # Transactional booking & cancellation
│       ├── emailService.ts   # Email templates & provider abstraction
│       ├── qrService.ts      # Ticket QR code generation
│       ├── seatHoldService.ts# Transactional holds with FOR UPDATE
│       └── waitlistService.ts# FIFO waitlist queue & offer lifecycle
├── tests/
│   └── business-logic.test.ts # Vitest integration & concurrency test suite
├── .env.example              # Environment variables template
├── SYSTEM_DESIGN.md          # 800-word System Design documentation
└── README.md
```

---

## 🔑 Demo Credentials

All test accounts use the password: **`Password1`**

| Role | Email | Purpose |
|---|---|---|
| **Admin** | `admin@bookit.dev` | Manage venues, seat categories & layouts |
| **Organiser** | `organiser@bookit.dev` | Create events, view sales analytics & revenues |
| **Organiser 2** | `organiser2@bookit.dev` | Secondary event organiser |
| **Customer** | `customer@bookit.dev` | Book tickets, view history, cancel bookings |
| **Customer 2** | `customer2@bookit.dev` | Pre-placed #1 on waitlist for Jazz Night |
| **Customer 3** | `customer3@bookit.dev` | Pre-placed #2 on waitlist for Jazz Night |

---

## ⚡ Quick Start & Local Setup

### 1. Prerequisites
- Node.js v20+
- PostgreSQL 18 (running locally or cloud instance)

### 2. Environment Setup
Copy `.env.example` to `.env` and adjust credentials if necessary:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ticketbooking?schema=public"
AUTH_SECRET="dev-secret-change-in-production-abc123xyz789"
NEXTAUTH_URL="http://localhost:3000"
SEAT_HOLD_TTL_MINUTES="10"
WAITLIST_OFFER_TTL_MINUTES="5"
CRON_SECRET="dev-cron-secret-abc123"
```

### 3. Database Initialization & Seeding
```bash
# Push Prisma schema to PostgreSQL
npx prisma db push

# Seed database with realistic demo data
npx tsx prisma/seed.ts
```

### 4. Run Development Server
```bash
npm run dev
# Server running at http://localhost:3000
```

---

## 🧪 Testing

The repository includes programmatic concurrency race condition tests verifying that parallel seat hold requests cannot overbook seats.

Run the test suite:
```bash
npx tsx node_modules/vitest/vitest.mjs run
```

### Test Suite Output:
- `✓` Allow User A to acquire a seat hold
- `✓` **CONCURRENCY TEST**: Exactly 1 request succeeds when User A & User B race for the same seat
- `✓` Automatic hold TTL expiration
- `✓` Booking creation from valid hold
- `✓` Idempotency key duplicate prevention
- `✓` Waitlist duplicate entry protection
- `✓` Automatic waitlist offer trigger upon booking cancellation

---

## 🛡️ Key System Architecture Explanations

### 1. Concurrency Protection (`seatHoldService.ts`)
When a user requests to hold seats:
1. Opens a `Serializable` transaction.
2. Issues `SELECT ... FOR UPDATE` on target `ShowSeat` records.
3. If any seat status is not `AVAILABLE`, rolls back immediately and throws `SeatUnavailableError` (`409 Conflict`).
4. Atomically updates status to `HELD` with `holdToken` and `holdExpiresAt`.

### 2. Automated Waitlist Queue (`waitlistService.ts`)
When a customer cancels a booking:
1. `cancelBooking()` marks booking as `CANCELLED` and releases seats to `AVAILABLE`.
2. Automatically identifies affected seat categories and calls `processWaitlistForCategory()`.
3. Selects the first `ACTIVE` entry in FIFO order (`position ASC`).
4. Places the seat into `HELD` state for the waitlisted customer and creates a time-limited `WaitlistOffer`.
5. Sends an email notification with a direct booking link.

### 3. Real-Time Seat Map (`realtime.ts` & `/api/events/[id]/seats/stream`)
- Connected clients establish a Server-Sent Events (SSE) connection.
- State changes (`HELD`, `BOOKED`, `AVAILABLE`) push updates immediately to all connected browsers viewing that event.
- Fallback polling is enabled automatically if SSE drops.

---

## 🚀 Production Build Verification
To verify production readiness:
```bash
npx next build
```
Build outputs clean static pages (`○`) and dynamic server handlers (`ƒ`) with zero TypeScript errors.
