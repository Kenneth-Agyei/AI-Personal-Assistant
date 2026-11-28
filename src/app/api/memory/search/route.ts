import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { MemoryService } from '@/modules/memory/service';

export async function GET(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const q = url.searchParams.get('q')?.trim() ?? '';
  if (!q) return jsonError('Query parameter q is required', 'VALIDATION_ERROR', 400);

  const limit = Number(url.searchParams.get('limit') ?? '10');
  const includeSensitive = url.searchParams.get('includeSensitive') === 'true';

  const svc = new MemoryService(db, sqlite);
  const memories = svc.searchMemories(auth.user.id, q, {
    limit: Number.isFinite(limit) ? limit : 10,
    includeSensitive,
  });

  return NextResponse.json({ memories });
}
