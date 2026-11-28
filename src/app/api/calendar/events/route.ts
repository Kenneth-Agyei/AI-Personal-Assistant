import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { CalendarService } from '@/modules/calendar/service';

const createEventSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  startTime: z.number().int(),
  endTime: z.number().int(),
  timezone: z.string().min(1).max(80).optional(),
  location: z.string().max(300).nullable().optional(),
  status: z.enum(['confirmed', 'tentative', 'cancelled']).optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const startRaw = url.searchParams.get('start');
  const endRaw = url.searchParams.get('end');
  const start = startRaw ? Number(startRaw) : undefined;
  const end = endRaw ? Number(endRaw) : undefined;

  const events = new CalendarService(db).listEvents(auth.user.id, {
    start: start && Number.isFinite(start) ? start : undefined,
    end: end && Number.isFinite(end) ? end : undefined,
  });
  return NextResponse.json({ events });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createEventSchema);
  if (!parsed.ok) return parsed.response;

  if (parsed.data.endTime <= parsed.data.startTime) {
    return jsonError('endTime must be after startTime', 'VALIDATION_ERROR', 400);
  }

  const svc = new CalendarService(db);
  const conflicts = svc.checkConflicts(auth.user.id, parsed.data.startTime, parsed.data.endTime);
  const event = svc.createEvent(auth.user.id, parsed.data);
  return NextResponse.json({ event, conflicts }, { status: 201 });
}
