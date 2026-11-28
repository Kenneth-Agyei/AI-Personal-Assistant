import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import {
  disconnectGoogleCalendar,
  getCalendarConnectionStatus,
  getGoogleCalendarConfig,
} from '@/modules/calendar/google';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const configured = getGoogleCalendarConfig() !== null;
  const connection = getCalendarConnectionStatus(db, auth.user.id);
  return NextResponse.json({ configured, connection });
}

export async function DELETE(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const removed = disconnectGoogleCalendar(db, auth.user.id);
  if (removed) {
    recordAuditEvent(db, {
      userId: auth.user.id,
      sessionId: auth.session.id,
      action: 'calendar.google_disconnect',
      resourceType: 'calendar_connection',
      status: 'executed',
    });
  }
  return NextResponse.json({ ok: true, removed });
}
