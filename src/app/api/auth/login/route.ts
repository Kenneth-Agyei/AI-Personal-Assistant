import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { users } from '@/db/schema';
import { recordAuditEvent } from '@/core/security/audit';
import { verifyPassword } from '@/core/security/password';
import { createSession, setSessionCookie } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function POST(req: Request): Promise<NextResponse> {
  const parsed = await parseJsonBody(req, loginSchema);
  if (!parsed.ok) return parsed.response;

  const { db } = getDatabase();
  const normalizedEmail = parsed.data.email.toLowerCase();

  const user = db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .get();

  if (!user) {
    recordAuditEvent(db, {
      action: 'auth.login',
      resourceType: 'user',
      status: 'denied',
      metadata: { reason: 'unknown_email', email: normalizedEmail },
    });
    return jsonError('Invalid credentials', 'INVALID_CREDENTIALS', 401);
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    recordAuditEvent(db, {
      userId: user.id,
      action: 'auth.login',
      resourceType: 'user',
      resourceId: user.id,
      status: 'denied',
      metadata: { reason: 'invalid_password' },
    });
    return jsonError('Invalid credentials', 'INVALID_CREDENTIALS', 401);
  }

  const { sessionId, rawToken, expiresAt } = createSession(db, user.id);

  recordAuditEvent(db, {
    userId: user.id,
    sessionId,
    action: 'auth.login',
    resourceType: 'session',
    resourceId: sessionId,
    status: 'executed',
  });

  const res = NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name },
    session: { id: sessionId, expiresAt },
  });
  setSessionCookie(res, rawToken, expiresAt);
  return res;
}
