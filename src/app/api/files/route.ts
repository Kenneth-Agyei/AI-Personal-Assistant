import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { FileService } from '@/modules/files/service';

export async function GET(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ files: new FileService(db, sqlite).listFiles(auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError('Expected multipart/form-data upload', 'VALIDATION_ERROR', 400);
  }

  const entry = form.get('file');
  if (!(entry instanceof File)) {
    return jsonError('Missing file field in form upload', 'VALIDATION_ERROR', 400);
  }

  try {
    const buffer = Buffer.from(await entry.arrayBuffer());
    const uploaded = new FileService(db, sqlite).uploadFile(auth.user.id, {
      originalName: entry.name || 'upload.txt',
      mimeType: entry.type || 'application/octet-stream',
      buffer,
    });

    recordAuditEvent(db, {
      userId: auth.user.id,
      sessionId: auth.session.id,
      action: 'file.upload',
      resourceType: 'file',
      resourceId: uploaded.id,
      status: 'executed',
      metadata: {
        fileName: uploaded.originalName,
        sizeBytes: uploaded.sizeBytes,
        extractionStatus: uploaded.extractionStatus,
      },
    });

    return NextResponse.json({ file: uploaded }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : 'File upload failed',
      'UPLOAD_ERROR',
      400,
    );
  }
}
