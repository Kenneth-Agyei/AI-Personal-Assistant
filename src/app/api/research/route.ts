import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ResearchService } from '@/modules/research/service';

const createResearchSchema = z.object({
  title: z.string().trim().min(1).max(200),
  question: z.string().trim().min(1).max(1000),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ sessions: new ResearchService(db).listSessions(auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createResearchSchema);
  if (!parsed.ok) return parsed.response;

  const session = new ResearchService(db).createSession(auth.user.id, parsed.data);
  return NextResponse.json({ session }, { status: 201 });
}
