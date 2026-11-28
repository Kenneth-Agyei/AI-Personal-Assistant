import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ProductivityService } from '@/modules/productivity/service';

const createHabitSchema = z.object({
  title: z.string().trim().min(1).max(200),
  frequency: z.enum(['daily', 'weekly', 'monthly']).optional(),
  streak: z.number().int().min(0).optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ habits: new ProductivityService(db).listHabits(auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createHabitSchema);
  if (!parsed.ok) return parsed.response;

  const habit = new ProductivityService(db).createHabit(auth.user.id, parsed.data);
  return NextResponse.json({ habit }, { status: 201 });
}
