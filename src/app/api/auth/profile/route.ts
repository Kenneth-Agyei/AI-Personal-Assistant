import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { users } from '@/db/schema';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(120).nullable(),
});

export async function PATCH(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const parsed = await parseJsonBody(req, updateProfileSchema);
  if (!parsed.ok) return parsed.response;

  db.update(users)
    .set({ name: parsed.data.name, updatedAt: Date.now() })
    .where(eq(users.id, auth.user.id))
    .run();

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'profile.update',
    resourceType: 'user',
    resourceId: auth.user.id,
    status: 'executed',
  });

  return NextResponse.json({
    user: { ...auth.user, name: parsed.data.name },
  });
}
