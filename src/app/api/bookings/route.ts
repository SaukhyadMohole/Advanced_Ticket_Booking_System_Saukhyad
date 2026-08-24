import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth-utils';
import { createBookingSchema } from '@/lib/validations';
import * as bookingService from '@/services/bookingService';
import * as emailService from '@/services/emailService';
import { handleApiError, successResponse, createdResponse } from '@/lib/errors';

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const data = createBookingSchema.parse(body);

    const booking = await bookingService.createBooking(
      session.user.id,
      data.eventId,
      data.holdToken,
      data.idempotencyKey
    );

    // Send confirmation email (non-blocking)
    try {
      await emailService.sendBookingConfirmation({
        to: session.user.email,
        userName: session.user.name,
        bookingReference: booking.reference,
        eventTitle: booking.event?.title || '',
        venue: booking.event?.venue?.name || '',
        date: booking.event?.date || new Date(),
        seats: booking.items.map((i) => i.seatLabel),
        category: booking.items[0]?.categoryName || '',
        totalAmount: booking.totalAmount.toString(),
        qrDataUrl: booking.qrData || undefined,
      });
    } catch (emailError) {
      console.error('Failed to send booking confirmation email:', emailError);
    }

    return createdResponse({
      id: booking.id,
      reference: booking.reference,
      totalAmount: booking.totalAmount,
      status: booking.status,
      items: booking.items,
      qrData: booking.qrData,
      event: booking.event,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const bookings = await bookingService.getUserBookings(session.user.id);

    return successResponse(bookings);
  } catch (error) {
    return handleApiError(error);
  }
}
