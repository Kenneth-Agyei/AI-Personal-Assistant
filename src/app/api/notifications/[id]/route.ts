import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { NotificationService } from '@/modules/notifications/service';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const ok = new NotificationService(db).markRead(id, auth.user.id);
  if (!ok) return jsonError('Notification not found or already read', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const ok = new NotificationService(db).deleteNotification(id, auth.user.id);
  if (!ok) return jsonError('Notification not found', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}
