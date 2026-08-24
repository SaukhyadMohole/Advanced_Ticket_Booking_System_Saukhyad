import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

// ─── Error Types ─────────────────────────────────────────────────────

export class AppError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public code: string = 'INTERNAL_ERROR'
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class SeatUnavailableError extends AppError {
  constructor(message = 'One or more seats are no longer available') {
    super(message, 409, 'SEAT_UNAVAILABLE');
  }
}

export class HoldExpiredError extends AppError {
  constructor() {
    super('Your seat hold has expired', 410, 'HOLD_EXPIRED');
  }
}

export class OfferExpiredError extends AppError {
  constructor() {
    super('This waitlist offer has expired', 410, 'OFFER_EXPIRED');
  }
}

// ─── Error Response Handler ──────────────────────────────────────────

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export function handleApiError(error: unknown): NextResponse<ErrorResponse> {
  // Zod validation errors
  if (error instanceof ZodError) {
    const details: Record<string, string[]> = {};
    error.issues.forEach((err) => {
      const path = err.path.join('.');
      if (!details[path]) details[path] = [];
      details[path].push(err.message);
    });
    return NextResponse.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details,
        },
      },
      { status: 400 }
    );
  }

  // Known application errors
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: error.statusCode }
    );
  }

  // Unknown errors — don't expose internals
  console.error('Unhandled error:', error);
  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    },
    { status: 500 }
  );
}

// ─── Success Response Helpers ────────────────────────────────────────

export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function createdResponse<T>(data: T) {
  return successResponse(data, 201);
}
