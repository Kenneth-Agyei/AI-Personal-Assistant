import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { ProactiveService } from '@/modules/proactive/service';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({
    briefing: new ProactiveService(db).getDailyBriefing(auth.user.id),
  });
}
