import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { importUserSnapshot, syncSnapshotSchema } from '@/modules/privacy/sync';

export async function POST(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, syncSnapshotSchema);
  if (!parsed.ok) return parsed.response;

  const summary = importUserSnapshot(db, sqlite, auth.user.id, auth.session.id, parsed.data);
  return NextResponse.json({ ok: true, summary });
}
