import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { ResearchService } from '@/modules/research/service';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const session = new ResearchService(db).getSessionWithSources(id, auth.user.id);
  if (!session) return jsonError('Research session not found', 'NOT_FOUND', 404);
  return NextResponse.json({ session });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new ResearchService(db).deleteSession(id, auth.user.id);
  if (!deleted) return jsonError('Research session not found', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}
