import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { runUserAutomationTick } from '@/core/scheduler/runner';
import { jsonError } from '@/lib/http';

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const outcome = await runUserAutomationTick(auth.user.id, auth.session.id);
  return NextResponse.json(outcome);
}
