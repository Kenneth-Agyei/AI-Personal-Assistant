import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { MemoryService } from '@/modules/memory/service';

const correctSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  source: z.string().trim().min(1).max(200).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, correctSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const memory = new MemoryService(db, sqlite).correctMemory(
    id,
    auth.user.id,
    parsed.data.content,
    parsed.data.source,
  );
  if (!memory) return jsonError('Memory not found', 'NOT_FOUND', 404);

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'memory.correct',
    resourceType: 'memory',
    resourceId: id,
    status: 'executed',
  });
  return NextResponse.json({ memory });
}
