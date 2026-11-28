import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { CalendarService } from '@/modules/calendar/service';

const updateReminderSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  reminderTime: z.number().int().optional(),
  completed: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, updateReminderSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const reminder = new CalendarService(db).updateReminder(id, auth.user.id, parsed.data);
  if (!reminder) return jsonError('Reminder not found', 'NOT_FOUND', 404);
  return NextResponse.json({ reminder });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new CalendarService(db).deleteReminder(id, auth.user.id);
  if (!deleted) return jsonError('Reminder not found', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}
