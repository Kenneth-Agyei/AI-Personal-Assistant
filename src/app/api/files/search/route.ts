import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { FileService } from '@/modules/files/service';

export async function GET(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const q = url.searchParams.get('q')?.trim() ?? '';
  if (!q) return jsonError('Query parameter q is required', 'VALIDATION_ERROR', 400);

  const results = new FileService(db, sqlite).searchChunks(auth.user.id, q, 15);
  return NextResponse.json({ results });
}
