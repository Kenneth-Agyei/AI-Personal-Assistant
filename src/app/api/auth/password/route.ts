import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { users } from '@/db/schema';
import { recordAuditEvent } from '@/core/security/audit';
import { hashPassword, verifyPassword } from '@/core/security/password';
import { getAuthContext, revokeOtherSessions } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export async function PATCH(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const parsed = await parseJsonBody(req, passwordChangeSchema);
  if (!parsed.ok) return parsed.response;

  const user = db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, auth.user.id))
    .get();

  if (!user) {
    return jsonError('User not found', 'USER_NOT_FOUND', 404);
  }

  const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    recordAuditEvent(db, {
      userId: auth.user.id,
      sessionId: auth.session.id,
      action: 'auth.password_change',
      resourceType: 'user',
      resourceId: auth.user.id,
      status: 'denied',
      metadata: { reason: 'invalid_current_password' },
    });
    return jsonError('Current password is incorrect', 'INVALID_CREDENTIALS', 401);
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  db.update(users)
    .set({ passwordHash: newHash, updatedAt: Date.now() })
    .where(eq(users.id, auth.user.id))
    .run();

  const revokedCount = revokeOtherSessions(db, auth.user.id, auth.session.id);

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'auth.password_change',
    resourceType: 'user',
    resourceId: auth.user.id,
    status: 'executed',
    metadata: { revokedOtherSessions: revokedCount },
  });

  return NextResponse.json({ ok: true, revokedOtherSessions: revokedCount });
}
