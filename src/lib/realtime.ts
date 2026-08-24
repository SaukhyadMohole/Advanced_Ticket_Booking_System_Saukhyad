import { EventEmitter } from 'events';

/**
 * Realtime service using an in-memory EventEmitter.
 * 
 * In a single-server deployment this works perfectly.
 * For multi-instance deployment, replace with Redis Pub/Sub.
 */

// Global event emitter for seat updates
const globalForEmitter = globalThis as unknown as {
  seatEmitter: EventEmitter | undefined;
};

export const seatEmitter =
  globalForEmitter.seatEmitter ?? new EventEmitter();

if (process.env.NODE_ENV !== 'production') {
  globalForEmitter.seatEmitter = seatEmitter;
}

// Set high listener limit since we may have many SSE connections
seatEmitter.setMaxListeners(1000);

export interface SeatUpdateEvent {
  eventId: string;
  seatIds: string[];
  status: string;
  timestamp: number;
}

/** Broadcast a seat status change to all connected clients */
export function broadcastSeatUpdate(
  eventId: string,
  seatIds: string[],
  status: string
) {
  const payload: SeatUpdateEvent = {
    eventId,
    seatIds,
    status,
    timestamp: Date.now(),
  };
  seatEmitter.emit(`seat-update:${eventId}`, payload);
}
