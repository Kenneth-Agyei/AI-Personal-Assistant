import { randomUUID } from 'crypto';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { users } from '@/db/schema';
import { recordAuditEvent } from '@/core/security/audit';
import { hashPassword } from '@/core/security/password';
import { createSession, setSessionCookie } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(120).optional(),
});

export async function POST(req: Request): Promise<NextResponse> {
  const parsed = await parseJsonBody(req, registerSchema);
  if (!parsed.ok) return parsed.response;

  const { db } = getDatabase();
  const normalizedEmail = parsed.data.email.toLowerCase();

  const existing = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .get();

  if (existing) {
    return jsonError('Email already registered', 'EMAIL_TAKEN', 409);
  }

  const userId = randomUUID();
  const now = Date.now();
  const passwordHash = await hashPassword(parsed.data.password);

  db.insert(users)
    .values({
      id: userId,
      email: normalizedEmail,
      passwordHash,
      name: parsed.data.name ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const { sessionId, rawToken, expiresAt } = createSession(db, userId);

  recordAuditEvent(db, {
    userId,
    sessionId,
    action: 'auth.register',
    resourceType: 'user',
    resourceId: userId,
    status: 'executed',
    metadata: { email: normalizedEmail },
  });

  const res = NextResponse.json(
    {
      user: { id: userId, email: normalizedEmail, name: parsed.data.name ?? null },
      session: { id: sessionId, expiresAt },
    },
    { status: 201 },
  );
  setSessionCookie(res, rawToken, expiresAt);
  return res;
}
