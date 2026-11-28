import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { exportUserData } from '@/modules/privacy/service';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'privacy.export',
    resourceType: 'user',
    resourceId: auth.user.id,
    status: 'executed',
  });

  const payload = exportUserData(db, auth.user.id);
  return NextResponse.json(payload);
}
