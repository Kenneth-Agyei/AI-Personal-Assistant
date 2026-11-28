import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { DeveloperService } from '@/modules/developer/service';

const registerRepoSchema = z.object({
  name: z.string().trim().min(1).max(120),
  localPath: z.string().trim().min(1).max(500),
  defaultBranch: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const inspectId = url.searchParams.get('inspectId');
  const dev = new DeveloperService(db);

  if (inspectId) {
    const inspection = dev.inspectRepositoryEntries(auth.user.id, inspectId);
    if (!inspection) return jsonError('Repository not found or inaccessible', 'NOT_FOUND', 404);
    return NextResponse.json({ inspection });
  }

  return NextResponse.json({ repositories: dev.listRepositories(auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, registerRepoSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const repository = new DeveloperService(db).registerRepository(auth.user.id, parsed.data);
    return NextResponse.json({ repository }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : 'Invalid repository path',
      'BAD_REQUEST',
      400,
    );
  }
}

export async function DELETE(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const id = new URL(req.url).searchParams.get('id');
  if (!id) return jsonError('Repository id is required', 'BAD_REQUEST', 400);

  const deleted = new DeveloperService(db).deleteRepository(id, auth.user.id);
  if (!deleted) return jsonError('Repository not found', 'NOT_FOUND', 404);
  return NextResponse.json({ deleted: true });
}
