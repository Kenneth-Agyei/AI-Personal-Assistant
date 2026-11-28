import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ProductivityService } from '@/modules/productivity/service';

const updateHabitSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly']).optional(),
  streak: z.number().int().min(0).optional(),
  lastCompletedAt: z.number().int().nullable().optional(),
  markCompleted: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, updateHabitSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const { markCompleted, ...rest } = parsed.data;
  const habit = new ProductivityService(db).updateHabit(id, auth.user.id, {
    ...rest,
    ...(markCompleted ? { lastCompletedAt: Date.now() } : {}),
  });
  if (!habit) return jsonError('Habit not found', 'NOT_FOUND', 404);
  return NextResponse.json({ habit });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new ProductivityService(db).deleteHabit(id, auth.user.id);
  if (!deleted) return jsonError('Habit not found', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}
