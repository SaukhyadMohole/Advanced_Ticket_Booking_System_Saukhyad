import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...\n');

  // ─── Clean existing data ──────────────────────────────────────────
  console.log('🗑️  Cleaning existing data...');
  await prisma.waitlistOffer.deleteMany();
  await prisma.waitlistEntry.deleteMany();
  await prisma.bookingItem.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.showSeat.deleteMany();
  await prisma.event.deleteMany();
  await prisma.venueSeat.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.seatCategory.deleteMany();
  await prisma.user.deleteMany();

  // ─── Seat Categories ──────────────────────────────────────────────
  console.log('📋 Creating seat categories...');
  const premium = await prisma.seatCategory.create({
    data: {
      name: 'Premium',
      color: '#8b5cf6',
      label: 'Premium',
      sortOrder: 0,
    },
  });

  const standard = await prisma.seatCategory.create({
    data: {
      name: 'Standard',
      color: '#3b82f6',
      label: 'Standard',
      sortOrder: 1,
    },
  });

  const economy = await prisma.seatCategory.create({
    data: {
      name: 'Economy',
      color: '#22c55e',
      label: 'Economy',
      sortOrder: 2,
    },
  });

  // ─── Users ─────────────────────────────────────────────────────────
  console.log('👤 Creating users...');
  const passwordHash = await bcrypt.hash('Password1', 12);

  const admin = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@bookit.dev',
      passwordHash,
      role: 'ADMIN',
    },
  });

  const organiser = await prisma.user.create({
    data: {
      name: 'Priya Sharma',
      email: 'organiser@bookit.dev',
      passwordHash,
      role: 'ORGANISER',
    },
  });

  const organiser2 = await prisma.user.create({
    data: {
      name: 'Rahul Mehta',
      email: 'organiser2@bookit.dev',
      passwordHash,
      role: 'ORGANISER',
    },
  });

  const customer1 = await prisma.user.create({
    data: {
      name: 'Ananya Patel',
      email: 'customer@bookit.dev',
      passwordHash,
      role: 'CUSTOMER',
    },
  });

  const customer2 = await prisma.user.create({
    data: {
      name: 'Vikram Singh',
      email: 'customer2@bookit.dev',
      passwordHash,
      role: 'CUSTOMER',
    },
  });

  const customer3 = await prisma.user.create({
    data: {
      name: 'Sneha Reddy',
      email: 'customer3@bookit.dev',
      passwordHash,
      role: 'CUSTOMER',
    },
  });

  // ─── Venues ────────────────────────────────────────────────────────
  console.log('🏟️  Creating venues...');

  // Helper to create seats for a venue
  async function createVenueWithSeats(
    venueData: { name: string; address: string; city: string },
    rowConfig: Array<{ label: string; count: number; categoryId: string }>
  ) {
    let totalSeats = 0;
    const venue = await prisma.venue.create({ data: venueData });

    for (const row of rowConfig) {
      for (let i = 1; i <= row.count; i++) {
        await prisma.venueSeat.create({
          data: {
            venueId: venue.id,
            categoryId: row.categoryId,
            row: row.label,
            number: i,
            label: `${row.label}${i}`,
            sortOrder: totalSeats,
          },
        });
        totalSeats++;
      }
    }

    await prisma.venue.update({
      where: { id: venue.id },
      data: { totalSeats },
    });

    return venue;
  }

  const venue1 = await createVenueWithSeats(
    {
      name: 'Stellar IMAX Cinemas',
      address: '42 MG Road, Indiranagar',
      city: 'Bangalore',
    },
    [
      { label: 'A', count: 10, categoryId: premium.id },
      { label: 'B', count: 10, categoryId: premium.id },
      { label: 'C', count: 12, categoryId: standard.id },
      { label: 'D', count: 12, categoryId: standard.id },
      { label: 'E', count: 14, categoryId: standard.id },
      { label: 'F', count: 14, categoryId: economy.id },
      { label: 'G', count: 14, categoryId: economy.id },
    ]
  );

  const venue2 = await createVenueWithSeats(
    {
      name: 'Phoenix Arena',
      address: '15 Brigade Road',
      city: 'Bangalore',
    },
    [
      { label: 'A', count: 8, categoryId: premium.id },
      { label: 'B', count: 8, categoryId: premium.id },
      { label: 'C', count: 10, categoryId: standard.id },
      { label: 'D', count: 10, categoryId: standard.id },
      { label: 'E', count: 12, categoryId: economy.id },
      { label: 'F', count: 12, categoryId: economy.id },
    ]
  );

  const venue3 = await createVenueWithSeats(
    {
      name: 'Horizon Concert Hall',
      address: '88 Park Street',
      city: 'Mumbai',
    },
    [
      { label: 'A', count: 6, categoryId: premium.id },
      { label: 'B', count: 8, categoryId: premium.id },
      { label: 'C', count: 10, categoryId: standard.id },
      { label: 'D', count: 10, categoryId: standard.id },
      { label: 'E', count: 12, categoryId: standard.id },
      { label: 'F', count: 14, categoryId: economy.id },
    ]
  );

  const venue4 = await createVenueWithSeats(
    {
      name: 'Galaxy Multiplex',
      address: '23 Jubilee Hills',
      city: 'Hyderabad',
    },
    [
      { label: 'A', count: 8, categoryId: premium.id },
      { label: 'B', count: 10, categoryId: standard.id },
      { label: 'C', count: 10, categoryId: standard.id },
      { label: 'D', count: 12, categoryId: economy.id },
      { label: 'E', count: 12, categoryId: economy.id },
    ]
  );

  // ─── Events ────────────────────────────────────────────────────────
  console.log('🎬 Creating events...');

  const now = new Date();
  const futureDate = (days: number, hours = 19) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hours, 0, 0, 0);
    return d;
  };

  async function createEventWithSeats(
    eventData: {
      title: string;
      description: string;
      type: 'MOVIE' | 'CONCERT' | 'THEATRE' | 'COMEDY' | 'SPORTS';
      organiserId: string;
      venueId: string;
      date: Date;
      posterUrl?: string;
    },
    pricing: Array<{ categoryId: string; price: number }>
  ) {
    const event = await prisma.event.create({
      data: {
        ...eventData,
        status: 'PUBLISHED',
        posterUrl: eventData.posterUrl || null,
      },
    });

    // Create ShowSeats
    const venueSeats = await prisma.venueSeat.findMany({
      where: { venueId: eventData.venueId },
    });

    const pricingMap = new Map(pricing.map((p) => [p.categoryId, p.price]));

    await prisma.showSeat.createMany({
      data: venueSeats.map((vs) => ({
        eventId: event.id,
        venueSeatId: vs.id,
        categoryId: vs.categoryId,
        status: 'AVAILABLE',
        price: pricingMap.get(vs.categoryId) || 0,
      })),
    });

    return event;
  }

  const event1 = await createEventWithSeats(
    {
      title: 'Interstellar: IMAX Re-Release',
      description:
        'Experience Christopher Nolan\'s masterpiece on the biggest IMAX screen in Bangalore. Journey through wormholes and across dimensions in this breathtaking sci-fi epic that explores love, time, and the survival of humanity. Starring Matthew McConaughey, Anne Hathaway, and Jessica Chastain. This special re-release features remastered IMAX footage with enhanced Dolby Atmos sound.',
      type: 'MOVIE',
      organiserId: organiser.id,
      venueId: venue1.id,
      date: futureDate(3),
      posterUrl: '/posters/interstellar.jpg',
    },
    [
      { categoryId: premium.id, price: 799 },
      { categoryId: standard.id, price: 499 },
      { categoryId: economy.id, price: 299 },
    ]
  );

  const event2 = await createEventWithSeats(
    {
      title: 'Arijit Singh Live — Soulful Nights Tour',
      description:
        'The voice that has defined a generation of Bollywood music comes to Bangalore! Arijit Singh performs his greatest hits live — from "Tum Hi Ho" to "Kesariya" — in an intimate concert setting. An unforgettable evening of soulful melodies, powerful vocals, and acoustic arrangements. VIP ticket holders get a meet & greet opportunity.',
      type: 'CONCERT',
      organiserId: organiser.id,
      venueId: venue2.id,
      date: futureDate(7, 20),
      posterUrl: '/posters/arijit.jpg',
    },
    [
      { categoryId: premium.id, price: 4999 },
      { categoryId: standard.id, price: 2499 },
      { categoryId: economy.id, price: 999 },
    ]
  );

  const event3 = await createEventWithSeats(
    {
      title: 'Dune: Part Three — Premiere Night',
      description:
        'Be among the first to witness the epic conclusion to Denis Villeneuve\'s science fiction saga. Paul Atreides faces his ultimate destiny as the forces of the known universe converge. Shot in stunning IMAX, this film promises to be the cinematic event of the year. Premiere night includes exclusive behind-the-scenes content.',
      type: 'MOVIE',
      organiserId: organiser.id,
      venueId: venue1.id,
      date: futureDate(14),
      posterUrl: '/posters/dune3.jpg',
    },
    [
      { categoryId: premium.id, price: 999 },
      { categoryId: standard.id, price: 599 },
      { categoryId: economy.id, price: 349 },
    ]
  );

  const event4 = await createEventWithSeats(
    {
      title: 'Zakir Khan — Haq Se Single Tour',
      description:
        'India\'s most beloved comedian brings his signature storytelling and relatable humor to the stage. Zakir Khan\'s "Haq Se Single" tour has been a nationwide phenomenon — join him for an evening of laughter, life observations, and his unique take on modern relationships and sakht launda philosophy.',
      type: 'COMEDY',
      organiserId: organiser2.id,
      venueId: venue3.id,
      date: futureDate(5, 20),
      posterUrl: '/posters/zakir.jpg',
    },
    [
      { categoryId: premium.id, price: 2499 },
      { categoryId: standard.id, price: 1499 },
      { categoryId: economy.id, price: 799 },
    ]
  );

  const event5 = await createEventWithSeats(
    {
      title: 'The Dark Knight — 20th Anniversary Screening',
      description:
        'Celebrate 20 years of the greatest superhero film ever made. Christopher Nolan\'s "The Dark Knight" returns to the big screen in a fully remastered 4K presentation. Heath Ledger\'s iconic performance as the Joker redefined cinema. Special screening includes a documentary about the making of the film.',
      type: 'MOVIE',
      organiserId: organiser2.id,
      venueId: venue4.id,
      date: futureDate(10),
      posterUrl: '/posters/darkknight.jpg',
    },
    [
      { categoryId: premium.id, price: 599 },
      { categoryId: standard.id, price: 399 },
      { categoryId: economy.id, price: 249 },
    ]
  );

  const event6 = await createEventWithSeats(
    {
      title: 'Prateek Kuhad — Cold/Mess Tour',
      description:
        'The indie music sensation who made Barack Obama\'s playlist comes to Bangalore with his most intimate tour yet. Prateek Kuhad performs acoustic versions of fan favorites along with unreleased new material. An evening of dreamy folk-pop in one of the city\'s most beautiful venues.',
      type: 'CONCERT',
      organiserId: organiser.id,
      venueId: venue3.id,
      date: futureDate(21, 19),
      posterUrl: '/posters/prateek.jpg',
    },
    [
      { categoryId: premium.id, price: 3499 },
      { categoryId: standard.id, price: 1999 },
      { categoryId: economy.id, price: 999 },
    ]
  );

  // Small event for waitlist demo — only 3 premium seats
  const event7 = await createEventWithSeats(
    {
      title: 'Exclusive Jazz Night — Limited Seats',
      description:
        'An ultra-exclusive jazz performance in an intimate setting. Only 52 seats available. Featuring the finest jazz musicians in the country performing classic standards and original compositions. Complimentary artisanal cocktails for Premium ticket holders. This is the event to test waitlist functionality — Premium seats will be scarce!',
      type: 'CONCERT',
      organiserId: organiser.id,
      venueId: venue4.id,
      date: futureDate(4, 21),
      posterUrl: '/posters/jazz.jpg',
    },
    [
      { categoryId: premium.id, price: 5999 },
      { categoryId: standard.id, price: 2999 },
      { categoryId: economy.id, price: 1499 },
    ]
  );

  // ─── Sample Bookings (for dashboard data) ─────────────────────────
  console.log('🎟️  Creating sample bookings...');

  // Book some seats for event1 as customer1
  const event1Seats = await prisma.showSeat.findMany({
    where: { eventId: event1.id, status: 'AVAILABLE' },
    take: 3,
    include: { venueSeat: true, category: true },
  });

  if (event1Seats.length >= 3) {
    const totalAmount = event1Seats.reduce((sum, s) => sum + Number(s.price), 0);

    const booking1 = await prisma.booking.create({
      data: {
        reference: 'TKT-2026-DEMO01',
        userId: customer1.id,
        eventId: event1.id,
        totalAmount,
        status: 'CONFIRMED',
        qrData: 'data:image/png;base64,placeholder',
        items: {
          create: event1Seats.map((s) => ({
            showSeatId: s.id,
            price: s.price,
            seatLabel: s.venueSeat.label,
            categoryName: s.category.name,
          })),
        },
      },
    });

    // Update seats to BOOKED
    await prisma.showSeat.updateMany({
      where: { id: { in: event1Seats.map((s) => s.id) } },
      data: { status: 'BOOKED', bookingId: booking1.id },
    });
  }

  // Book seats for event2 as customer2
  const event2Seats = await prisma.showSeat.findMany({
    where: { eventId: event2.id, status: 'AVAILABLE' },
    take: 2,
    include: { venueSeat: true, category: true },
  });

  if (event2Seats.length >= 2) {
    const totalAmount = event2Seats.reduce((sum, s) => sum + Number(s.price), 0);

    const booking2 = await prisma.booking.create({
      data: {
        reference: 'TKT-2026-DEMO02',
        userId: customer2.id,
        eventId: event2.id,
        totalAmount,
        status: 'CONFIRMED',
        qrData: 'data:image/png;base64,placeholder',
        items: {
          create: event2Seats.map((s) => ({
            showSeatId: s.id,
            price: s.price,
            seatLabel: s.venueSeat.label,
            categoryName: s.category.name,
          })),
        },
      },
    });

    await prisma.showSeat.updateMany({
      where: { id: { in: event2Seats.map((s) => s.id) } },
      data: { status: 'BOOKED', bookingId: booking2.id },
    });
  }

  // Book ALL premium seats for event7 (Jazz Night) to set up waitlist demo
  const event7PremiumSeats = await prisma.showSeat.findMany({
    where: {
      eventId: event7.id,
      status: 'AVAILABLE',
      category: { name: 'Premium' },
    },
    include: { venueSeat: true, category: true },
  });

  if (event7PremiumSeats.length > 0) {
    const totalAmount = event7PremiumSeats.reduce((sum, s) => sum + Number(s.price), 0);

    const booking3 = await prisma.booking.create({
      data: {
        reference: 'TKT-2026-JAZZ01',
        userId: customer1.id,
        eventId: event7.id,
        totalAmount,
        status: 'CONFIRMED',
        qrData: 'data:image/png;base64,placeholder',
        items: {
          create: event7PremiumSeats.map((s) => ({
            showSeatId: s.id,
            price: s.price,
            seatLabel: s.venueSeat.label,
            categoryName: s.category.name,
          })),
        },
      },
    });

    await prisma.showSeat.updateMany({
      where: { id: { in: event7PremiumSeats.map((s) => s.id) } },
      data: { status: 'BOOKED', bookingId: booking3.id },
    });

    // Customer2 joins Premium waitlist for event7
    await prisma.waitlistEntry.create({
      data: {
        userId: customer2.id,
        eventId: event7.id,
        categoryId: premium.id,
        status: 'ACTIVE',
        position: 1,
      },
    });

    // Customer3 also joins Premium waitlist
    await prisma.waitlistEntry.create({
      data: {
        userId: customer3.id,
        eventId: event7.id,
        categoryId: premium.id,
        status: 'ACTIVE',
        position: 2,
      },
    });
  }

  // ─── Summary ───────────────────────────────────────────────────────
  console.log('\n✅ Seed completed successfully!\n');
  console.log('📊 Summary:');
  console.log(`   Users:       ${await prisma.user.count()}`);
  console.log(`   Venues:      ${await prisma.venue.count()}`);
  console.log(`   Categories:  ${await prisma.seatCategory.count()}`);
  console.log(`   Events:      ${await prisma.event.count()}`);
  console.log(`   ShowSeats:   ${await prisma.showSeat.count()}`);
  console.log(`   Bookings:    ${await prisma.booking.count()}`);
  console.log(`   Waitlist:    ${await prisma.waitlistEntry.count()}`);
  
  console.log('\n🔑 Demo Credentials (all use password "Password1"):');
  console.log('   Admin:     admin@bookit.dev');
  console.log('   Organiser: organiser@bookit.dev');
  console.log('   Customer:  customer@bookit.dev');
  console.log('   Customer2: customer2@bookit.dev');
  console.log('   Customer3: customer3@bookit.dev');
  
  console.log('\n🎫 Waitlist Demo Setup:');
  console.log('   Event: "Exclusive Jazz Night — Limited Seats"');
  console.log('   All Premium seats booked by customer@bookit.dev');
  console.log('   customer2@bookit.dev is #1 on Premium waitlist');
  console.log('   customer3@bookit.dev is #2 on Premium waitlist');
  console.log('   → Cancel a Premium booking to trigger waitlist flow!\n');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
