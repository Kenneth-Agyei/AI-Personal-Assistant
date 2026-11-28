import { createHash, randomBytes, randomUUID } from 'crypto';
import { and, eq, gt, isNull, ne } from 'drizzle-orm';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import type { AssistantDatabase } from '@/db';
import { sessions, users } from '@/db/schema';

export const SESSION_COOKIE_NAME = 'kenny_session';
export const DEFAULT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
}

export interface AuthContext {
  user: AuthenticatedUser;
  session: {
    id: string;
    expiresAt: number;
  };
}

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

/**
 * Creates a server-backed session; only the SHA-256 hash of the token is stored.
 */
export function createSession(
  db: AssistantDatabase,
  userId: string,
  ttlMs = DEFAULT_SESSION_TTL_MS,
): { sessionId: string; rawToken: string; expiresAt: number } {
  const sessionId = randomUUID();
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const expiresAt = now + ttlMs;

  db.insert(sessions)
    .values({
      id: sessionId,
      userId,
      tokenHash,
      expiresAt,
      createdAt: now,
    })
    .run();

  return { sessionId, rawToken, expiresAt };
}

/**
 * Validates a raw session token against non-revoked, unexpired SQLite sessions.
 */
export function authenticateSessionToken(
  db: AssistantDatabase,
  rawToken: string,
  now = Date.now(),
): AuthContext | null {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);

  const row = db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
      name: users.name,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now),
      ),
    )
    .get();

  if (!row) return null;

  return {
    user: {
      id: row.userId,
      email: row.email,
      name: row.name,
    },
    session: {
      id: row.sessionId,
      expiresAt: row.expiresAt,
    },
  };
}

/**
 * Extracts and verifies auth context from Authorization Bearer header or HttpOnly session cookie.
 */
export async function getAuthContext(
  db: AssistantDatabase,
  req?: Request,
): Promise<AuthContext | null> {
  if (req) {
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      return authenticateSessionToken(db, token);
    }
    const cookieHeader = req.headers.get('cookie');
    if (cookieHeader) {
      const parsed = parseCookieValue(cookieHeader, SESSION_COOKIE_NAME);
      if (parsed) {
        return authenticateSessionToken(db, parsed);
      }
    }
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      return authenticateSessionToken(db, token);
    }
  } catch {
    // cookies() throws outside a Next.js request context (e.g., unit tests).
  }
  return null;
}

function parseCookieValue(cookieHeader: string, targetName: string): string | null {
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === targetName) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

/**
 * Revokes a single session owned by userId.
 */
export function revokeSession(db: AssistantDatabase, sessionId: string, userId: string): boolean {
  const result = db
    .update(sessions)
    .set({ revokedAt: Date.now() })
    .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .run();
  return result.changes > 0;
}

/**
 * Revokes all sessions for a user except keepSessionId (used after password change).
 */
export function revokeOtherSessions(
  db: AssistantDatabase,
  userId: string,
  keepSessionId: string,
): number {
  const result = db
    .update(sessions)
    .set({ revokedAt: Date.now() })
    .where(
      and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId), isNull(sessions.revokedAt)),
    )
    .run();
  return result.changes;
}

export function setSessionCookie(res: NextResponse, rawToken: string, expiresAt: number): void {
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt),
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}
