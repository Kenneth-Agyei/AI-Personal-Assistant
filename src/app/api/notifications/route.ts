import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { NotificationService } from '@/modules/notifications/service';

const createNotifSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(2000),
  priority: z.enum(['critical', 'important', 'normal', 'low']).optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const unreadOnly = url.searchParams.get('unread') === 'true';
  const items = new NotificationService(db).listNotifications(auth.user.id, unreadOnly);
  return NextResponse.json({ notifications: items });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createNotifSchema);
  if (!parsed.ok) return parsed.response;

  const notification = new NotificationService(db).createNotification(auth.user.id, parsed.data);
  return NextResponse.json({ notification }, { status: 201 });
}

export async function PATCH(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const marked = new NotificationService(db).markAllRead(auth.user.id);
  return NextResponse.json({ ok: true, marked });
}
