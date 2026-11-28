import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ResearchService } from '@/modules/research/service';

const compileSchema = z.object({
  synthesisNotes: z.string().max(5000).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, compileSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const session = new ResearchService(db).compileReport(
    id,
    auth.user.id,
    parsed.data.synthesisNotes,
  );
  if (!session) return jsonError('Research session not found', 'NOT_FOUND', 404);
  return NextResponse.json({ session });
}
