import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { MemoryService } from '@/modules/memory/service';

const updateMemorySchema = z.object({
  category: z
    .enum([
      'fact',
      'preference',
      'person',
      'project',
      'goal',
      'event',
      'habit',
      'decision',
      'context',
    ])
    .optional(),
  content: z.string().trim().min(1).max(2000).optional(),
  source: z.string().trim().min(1).max(200).optional(),
  confidence: z.number().min(0).max(1).optional(),
  relevance: z.number().min(0).max(1).optional(),
  lifecycleState: z.enum(['active', 'archived', 'conflicted']).optional(),
  privacyLevel: z.enum(['private', 'standard', 'sensitive']).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const memory = new MemoryService(db, sqlite).getMemoryById(id, auth.user.id);
  if (!memory) return jsonError('Memory not found', 'NOT_FOUND', 404);
  return NextResponse.json({ memory });
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, updateMemorySchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const memory = new MemoryService(db, sqlite).updateMemory(id, auth.user.id, parsed.data);
  if (!memory) return jsonError('Memory not found', 'NOT_FOUND', 404);

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'memory.update',
    resourceType: 'memory',
    resourceId: id,
    status: 'executed',
  });
  return NextResponse.json({ memory });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new MemoryService(db, sqlite).deleteMemory(id, auth.user.id);
  if (!deleted) return jsonError('Memory not found', 'NOT_FOUND', 404);

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'memory.delete',
    resourceType: 'memory',
    resourceId: id,
    status: 'executed',
  });
  return NextResponse.json({ ok: true });
}
