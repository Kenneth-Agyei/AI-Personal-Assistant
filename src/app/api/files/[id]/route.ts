import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { FileService } from '@/modules/files/service';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const file = new FileService(db, sqlite).getFileWithChunks(id, auth.user.id);
  if (!file) return jsonError('File not found', 'NOT_FOUND', 404);
  return NextResponse.json({ file });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new FileService(db, sqlite).deleteFile(id, auth.user.id);
  if (!deleted) return jsonError('File not found', 'NOT_FOUND', 404);

  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'file.delete',
    resourceType: 'file',
    resourceId: id,
    status: 'executed',
  });
  return NextResponse.json({ ok: true });
}
