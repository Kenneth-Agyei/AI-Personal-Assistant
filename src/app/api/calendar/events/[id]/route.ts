import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { CalendarService } from '@/modules/calendar/service';

const updateEventSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  startTime: z.number().int().optional(),
  endTime: z.number().int().optional(),
  timezone: z.string().min(1).max(80).optional(),
  location: z.string().max(300).nullable().optional(),
  status: z.enum(['confirmed', 'tentative', 'cancelled']).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const event = new CalendarService(db).getEventById(id, auth.user.id);
  if (!event) return jsonError('Event not found', 'NOT_FOUND', 404);
  return NextResponse.json({ event });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, updateEventSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  try {
    const event = new CalendarService(db).updateEvent(id, auth.user.id, parsed.data);
    if (!event) return jsonError('Event not found', 'NOT_FOUND', 404);
    return NextResponse.json({ event });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : 'Invalid event window',
      'VALIDATION_ERROR',
      400,
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new CalendarService(db).deleteEvent(id, auth.user.id);
  if (!deleted) return jsonError('Event not found', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}
