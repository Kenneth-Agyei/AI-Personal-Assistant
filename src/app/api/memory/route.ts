import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import {
  MemoryService,
  type MemoryCategory,
  type MemoryLifecycleState,
  type MemoryPrivacyLevel,
} from '@/modules/memory/service';

const createMemorySchema = z.object({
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
  content: z.string().trim().min(1).max(2000),
  source: z.string().trim().min(1).max(200).optional(),
  confidence: z.number().min(0).max(1).optional(),
  relevance: z.number().min(0).max(1).optional(),
  privacyLevel: z.enum(['private', 'standard', 'sensitive']).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const categoryParam = url.searchParams.get('category') as MemoryCategory | null;
  const stateParam = url.searchParams.get('state') as MemoryLifecycleState | null;
  const privacyParam = url.searchParams.get('privacy') as MemoryPrivacyLevel | null;
  const limit = Number(url.searchParams.get('limit') ?? '50');
  const offset = Number(url.searchParams.get('offset') ?? '0');

  const svc = new MemoryService(db, sqlite);
  const items = svc.listMemories({
    userId: auth.user.id,
    categories: categoryParam ? [categoryParam] : undefined,
    lifecycleStates: stateParam ? [stateParam] : undefined,
    privacyLevels: privacyParam ? [privacyParam] : undefined,
    limit: Number.isFinite(limit) ? limit : 50,
    offset: Number.isFinite(offset) ? offset : 0,
  });

  return NextResponse.json({ memories: items });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createMemorySchema);
  if (!parsed.ok) return parsed.response;

  const svc = new MemoryService(db, sqlite);
  const duplicate = svc.detectDuplicate(auth.user.id, parsed.data.content);
  if (duplicate) {
    return NextResponse.json(
      { error: 'Duplicate memory detected', code: 'DUPLICATE_MEMORY', existingId: duplicate.id },
      { status: 409 },
    );
  }

  const conflict = svc.detectPotentialConflict(
    auth.user.id,
    parsed.data.content,
    parsed.data.category ?? 'fact',
  );

  const memory = svc.createMemory(auth.user.id, {
    ...parsed.data,
    metadata: conflict
      ? { ...(parsed.data.metadata ?? {}), potentialConflictWithId: conflict.id }
      : parsed.data.metadata,
  });

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'memory.create',
    resourceType: 'memory',
    resourceId: memory.id,
    status: 'executed',
    metadata: { category: memory.category, privacyLevel: memory.privacyLevel },
  });

  return NextResponse.json({ memory, potentialConflictId: conflict?.id ?? null }, { status: 201 });
}
