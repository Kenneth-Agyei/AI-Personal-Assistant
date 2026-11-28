import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { CommunicationService } from '@/modules/communication/service';

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await params;
  const deleted = new CommunicationService(db).deletePerson(id, auth.user.id);
  if (!deleted) return jsonError('Contact not found', 'NOT_FOUND', 404);
  return NextResponse.json({ deleted: true });
}
