import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ProductivityService } from '@/modules/productivity/service';

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  deadline: z.number().int().nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, updateTaskSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const task = new ProductivityService(db).updateTask(id, auth.user.id, parsed.data);
  if (!task) return jsonError('Task not found', 'NOT_FOUND', 404);
  return NextResponse.json({ task });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = new ProductivityService(db).deleteTask(id, auth.user.id);
  if (!deleted) return jsonError('Task not found', 'NOT_FOUND', 404);
  return NextResponse.json({ ok: true });
}
