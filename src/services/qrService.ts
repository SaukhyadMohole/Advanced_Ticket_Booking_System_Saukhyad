import QRCode from 'qrcode';

/**
 * QR Service — generates QR codes for booking tickets.
 */

interface QRPayload {
  reference: string;
  event: string;
  venue: string;
  date: string;
  seats: string[];
}

/** Generate a QR code data URL from booking information */
export async function generateQRData(payload: QRPayload): Promise<string> {
  const qrContent = JSON.stringify({
    ref: payload.reference,
    evt: payload.event,
    ven: payload.venue,
    dt: payload.date,
    seats: payload.seats,
    ver: 1, // version for future compatibility
  });

  const qrDataUrl = await QRCode.toDataURL(qrContent, {
    width: 300,
    margin: 2,
    color: {
      dark: '#1a1a2e',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });

  return qrDataUrl;
}

/** Generate a QR code as a buffer (for email attachments) */
export async function generateQRBuffer(payload: QRPayload): Promise<Buffer> {
  const qrContent = JSON.stringify({
    ref: payload.reference,
    evt: payload.event,
    ven: payload.venue,
    dt: payload.date,
    seats: payload.seats,
    ver: 1,
  });

  return QRCode.toBuffer(qrContent, {
    width: 300,
    margin: 2,
    color: {
      dark: '#1a1a2e',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
}
