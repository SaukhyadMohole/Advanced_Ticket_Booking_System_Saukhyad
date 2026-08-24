import { Resend } from 'resend';
import { config } from '@/lib/config';

/**
 * Email Service — provider abstraction with Resend and console fallback.
 *
 * If RESEND_API_KEY is not set, emails are logged to console (dev mode).
 */

interface EmailProvider {
  send(options: EmailOptions): Promise<void>;
}

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

// ─── Resend Provider ─────────────────────────────────────────────────

class ResendProvider implements EmailProvider {
  private client: Resend;

  constructor(apiKey: string) {
    this.client = new Resend(apiKey);
  }

  async send(options: EmailOptions): Promise<void> {
    await this.client.emails.send({
      from: config.emailFrom,
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
  }
}

// ─── Console Fallback (Development) ──────────────────────────────────

class ConsoleProvider implements EmailProvider {
  async send(options: EmailOptions): Promise<void> {
    console.log('\n📧 ═══════════ EMAIL (dev mode) ═══════════');
    console.log(`To: ${options.to}`);
    console.log(`Subject: ${options.subject}`);
    console.log(`Body (HTML): ${options.html.substring(0, 500)}...`);
    console.log('═══════════════════════════════════════════\n');
  }
}

// ─── Provider Factory ────────────────────────────────────────────────

function getProvider(): EmailProvider {
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey && apiKey.length > 0) {
    return new ResendProvider(apiKey);
  }
  return new ConsoleProvider();
}

const provider = getProvider();

// ─── Email Templates ─────────────────────────────────────────────────

interface BookingConfirmationData {
  to: string;
  userName: string;
  bookingReference: string;
  eventTitle: string;
  venue: string;
  date: Date;
  seats: string[];
  category: string;
  totalAmount: string;
  qrDataUrl?: string;
}

export async function sendBookingConfirmation(
  data: BookingConfirmationData
): Promise<void> {
  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(data.date);

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f0f0f5; margin: 0; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; padding: 32px; text-align: center; }
        .header h1 { margin: 0; font-size: 28px; }
        .header p { margin: 8px 0 0; opacity: 0.9; font-size: 16px; }
        .content { padding: 32px; }
        .detail-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #f0f0f5; }
        .detail-label { color: #6b7280; font-size: 14px; }
        .detail-value { color: #1f2937; font-weight: 600; font-size: 14px; }
        .total-row { display: flex; justify-content: space-between; padding: 16px 0; margin-top: 8px; border-top: 2px solid #6366f1; }
        .total-label { color: #1f2937; font-weight: 700; font-size: 18px; }
        .total-value { color: #6366f1; font-weight: 700; font-size: 18px; }
        .qr-section { text-align: center; padding: 24px; background: #f8f9fa; }
        .qr-section img { width: 200px; height: 200px; }
        .reference { text-align: center; background: #f0f0ff; padding: 16px; border-radius: 8px; margin: 16px 0; }
        .reference-code { font-size: 24px; font-weight: 700; color: #6366f1; letter-spacing: 2px; }
        .footer { text-align: center; padding: 24px; color: #9ca3af; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎟️ Booking Confirmed!</h1>
          <p>Your tickets are ready</p>
        </div>
        <div class="content">
          <div class="reference">
            <p style="margin: 0 0 4px; color: #6b7280; font-size: 12px;">BOOKING REFERENCE</p>
            <div class="reference-code">${data.bookingReference}</div>
          </div>
          <div class="detail-row">
            <span class="detail-label">Event</span>
            <span class="detail-value">${data.eventTitle}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Venue</span>
            <span class="detail-value">${data.venue}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Date & Time</span>
            <span class="detail-value">${formattedDate}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Seats</span>
            <span class="detail-value">${data.seats.join(', ')}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Category</span>
            <span class="detail-value">${data.category}</span>
          </div>
          <div class="total-row">
            <span class="total-label">Total Amount</span>
            <span class="total-value">₹${data.totalAmount}</span>
          </div>
        </div>
        ${data.qrDataUrl ? `
        <div class="qr-section">
          <p style="margin: 0 0 12px; color: #6b7280; font-size: 14px;">Scan at entry</p>
          <img src="${data.qrDataUrl}" alt="QR Ticket" />
        </div>
        ` : ''}
        <div class="footer">
          <p>Thank you for booking with ${config.appName}!</p>
          <p>Please show this QR code at the venue entrance.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await provider.send({
    to: data.to,
    subject: `🎟️ Booking Confirmed — ${data.bookingReference} | ${data.eventTitle}`,
    html,
  });
}

interface WaitlistOfferData {
  to: string;
  userName: string;
  eventTitle: string;
  venue: string;
  date: Date;
  seatLabel: string;
  category: string;
  price: string;
  expiresAt: Date;
  offerUrl: string;
}

export async function sendWaitlistOfferEmail(
  data: WaitlistOfferData
): Promise<void> {
  const formattedDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(data.date);

  const expiresFormatted = new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(data.expiresAt);

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: 'Segoe UI', sans-serif; background: #f0f0f5; margin: 0; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #f59e0b, #ef4444); color: white; padding: 32px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; }
        .content { padding: 32px; }
        .alert { background: #fef3cd; border: 1px solid #ffc107; border-radius: 8px; padding: 16px; margin: 16px 0; text-align: center; }
        .alert strong { color: #856404; }
        .btn { display: inline-block; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; padding: 16px 32px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 16px; margin: 16px 0; }
        .footer { text-align: center; padding: 24px; color: #9ca3af; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>⏰ A Seat is Available!</h1>
          <p>Your waitlist spot has come through</p>
        </div>
        <div class="content">
          <p>Hi ${data.userName},</p>
          <p>Great news! A <strong>${data.category}</strong> seat has become available for:</p>
          <p><strong>${data.eventTitle}</strong> at ${data.venue}</p>
          <p>${formattedDate}</p>
          <p>Seat: <strong>${data.seatLabel}</strong> — ₹${data.price}</p>
          
          <div class="alert">
            <strong>⏰ This offer expires at ${expiresFormatted}.</strong><br>
            Complete your booking before then or it will be offered to the next person.
          </div>

          <div style="text-align: center;">
            <a href="${data.offerUrl}" class="btn">Book Now →</a>
          </div>
        </div>
        <div class="footer">
          <p>If you don't want this seat, simply ignore this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await provider.send({
    to: data.to,
    subject: `⏰ Waitlist Offer — Seat available for ${data.eventTitle}!`,
    html,
  });
}
