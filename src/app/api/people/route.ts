import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { CommunicationService } from '@/modules/communication/service';

const createPersonSchema = z.object({
  name: z.string().trim().min(1).max(120),
  relationship: z.string().trim().max(80).optional(),
  email: z.string().trim().email().max(200).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  birthday: z
    .string()
    .trim()
    .regex(/^(\d{4}-)?\d{2}-\d{2}$/, 'Use YYYY-MM-DD or MM-DD')
    .nullable()
    .optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const comm = new CommunicationService(db);
  return NextResponse.json({
    people: comm.listPeople(auth.user.id),
    upcomingBirthdays: comm.getUpcomingBirthdays(auth.user.id, 30),
  });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createPersonSchema);
  if (!parsed.ok) return parsed.response;

  const person = new CommunicationService(db).createPerson(auth.user.id, parsed.data);
  return NextResponse.json({ person }, { status: 201 });
}
