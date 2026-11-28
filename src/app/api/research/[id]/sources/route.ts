import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ResearchService } from '@/modules/research/service';

const addSourceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  sourceType: z.enum(['url', 'file', 'note']),
  url: z.string().url().nullable().optional(),
  fileId: z.string().nullable().optional(),
  excerpt: z.string().trim().min(1).max(4000),
  reliability: z.enum(['primary', 'secondary', 'unverified']).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, addSourceSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const source = new ResearchService(db).addSource(auth.user.id, id, parsed.data);
  if (!source) return jsonError('Research session not found', 'NOT_FOUND', 404);
  return NextResponse.json({ source }, { status: 201 });
}
