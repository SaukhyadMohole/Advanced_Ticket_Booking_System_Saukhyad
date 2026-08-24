import { auth } from '@/lib/auth';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import type { Role } from '@prisma/client';

/** Get the authenticated session or throw UnauthorizedError */
export async function requireAuth() {
  const session = await auth();
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  return session;
}

/** Require authentication AND one of the specified roles */
export async function requireRole(...roles: Role[]) {
  const session = await requireAuth();
  if (!roles.includes(session.user.role)) {
    throw new ForbiddenError();
  }
  return session;
}

/** Get current user ID from session, or null if not authenticated */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}
