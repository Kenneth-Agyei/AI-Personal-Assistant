import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ProductivityService } from '@/modules/productivity/service';

const updateGoalSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  targetDate: z.number().int().nullable().optional(),
  status: z.enum(['active', 'completed', 'archived']).optional(),
  progress: z.number().min(0).max(1).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, updateGoalSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const goal = new ProductivityService(db).updateGoal(id, auth.user.id, parsed.data);
  if (!goal) return jsonError('Goal not found', 'NOT_FOUND', 404);
  return NextResponse.json({ goal });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new ProductivityService(db).deleteGoal(id, auth.user.id);
  if (!deleted) return jsonError('Goal not found', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}
