import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { CalendarService } from '@/modules/calendar/service';

const createReminderSchema = z.object({
  title: z.string().trim().min(1).max(200),
  reminderTime: z.number().int(),
  completed: z.boolean().optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const completedParam = url.searchParams.get('completed');
  const completed =
    completedParam === 'true' ? true : completedParam === 'false' ? false : undefined;

  return NextResponse.json({
    reminders: new CalendarService(db).listReminders(auth.user.id, completed),
  });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createReminderSchema);
  if (!parsed.ok) return parsed.response;

  const reminder = new CalendarService(db).createReminder(auth.user.id, parsed.data);
  return NextResponse.json({ reminder }, { status: 201 });
}
