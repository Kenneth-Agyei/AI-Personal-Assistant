import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { listUserAuditEvents } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const url = new URL(req.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? '50');
  const limit = Number.isFinite(rawLimit) ? rawLimit : 50;

  const events = listUserAuditEvents(db, auth.user.id, limit);
  return NextResponse.json({ events });
}
