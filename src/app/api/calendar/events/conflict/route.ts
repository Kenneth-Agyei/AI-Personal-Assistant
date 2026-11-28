import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { CalendarService } from '@/modules/calendar/service';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const start = Number(url.searchParams.get('start'));
  const end = Number(url.searchParams.get('end'));
  const excludeId = url.searchParams.get('excludeId') ?? undefined;

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return jsonError(
      'Valid numeric start and end timestamps (end > start) required',
      'VALIDATION_ERROR',
      400,
    );
  }

  const conflicts = new CalendarService(db).checkConflicts(auth.user.id, start, end, excludeId);
  return NextResponse.json({ conflicts });
}
