import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ProductivityService, type TaskStatus } from '@/modules/productivity/service';

const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  deadline: z.number().int().nullable().optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const url = new URL(req.url);
  const status = url.searchParams.get('status') as TaskStatus | null;
  const tasks = new ProductivityService(db).listTasks(auth.user.id, status ?? undefined);
  return NextResponse.json({ tasks });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createTaskSchema);
  if (!parsed.ok) return parsed.response;

  const task = new ProductivityService(db).createTask(auth.user.id, parsed.data);
  return NextResponse.json({ task }, { status: 201 });
}
