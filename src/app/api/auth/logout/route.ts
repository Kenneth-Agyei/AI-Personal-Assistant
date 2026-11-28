import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { clearSessionCookie, getAuthContext, revokeSession } from '@/core/security/session';

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);

  if (auth) {
    revokeSession(db, auth.session.id, auth.user.id);
    recordAuditEvent(db, {
      userId: auth.user.id,
      sessionId: auth.session.id,
      action: 'auth.logout',
      resourceType: 'session',
      resourceId: auth.session.id,
      status: 'executed',
    });
  }

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
