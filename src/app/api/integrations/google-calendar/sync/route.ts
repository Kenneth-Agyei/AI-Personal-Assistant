import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { syncGoogleCalendarEvents } from '@/modules/calendar/google';

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  try {
    const result = await syncGoogleCalendarEvents(db, auth.user.id);
    recordAuditEvent(db, {
      userId: auth.user.id,
      sessionId: auth.session.id,
      action: 'calendar.google_sync',
      resourceType: 'calendar_event',
      status: 'executed',
      metadata: { imported: result.imported },
    });
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Sync failed', 'SYNC_ERROR', 400);
  }
}
