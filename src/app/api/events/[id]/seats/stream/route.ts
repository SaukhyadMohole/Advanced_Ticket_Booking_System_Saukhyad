import { NextRequest } from 'next/server';
import { seatEmitter, SeatUpdateEvent } from '@/lib/realtime';
import { handleApiError } from '@/lib/errors';

/**
 * Server-Sent Events endpoint for real-time seat updates.
 * Clients subscribe per event and receive seat status changes.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: eventId } = await params;

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        // Send initial keepalive
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: 'connected', eventId })}\n\n`)
        );

        // Listen for seat updates for this event
        const listener = (data: SeatUpdateEvent) => {
          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'seat-update', ...data })}\n\n`
              )
            );
          } catch {
            // Client disconnected
            cleanup();
          }
        };

        const channelName = `seat-update:${eventId}`;
        seatEmitter.on(channelName, listener);

        // Send heartbeat every 30 seconds to keep connection alive
        const heartbeat = setInterval(() => {
          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'heartbeat' })}\n\n`)
            );
          } catch {
            cleanup();
          }
        }, 30000);

        function cleanup() {
          seatEmitter.off(channelName, listener);
          clearInterval(heartbeat);
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }

        // Handle client disconnect
        req.signal.addEventListener('abort', cleanup);
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no', // Disable nginx buffering
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
