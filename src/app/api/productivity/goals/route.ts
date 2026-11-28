import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { ProductivityService } from '@/modules/productivity/service';

const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  targetDate: z.number().int().nullable().optional(),
  status: z.enum(['active', 'completed', 'archived']).optional(),
  progress: z.number().min(0).max(1).optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ goals: new ProductivityService(db).listGoals(auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createGoalSchema);
  if (!parsed.ok) return parsed.response;

  const goal = new ProductivityService(db).createGoal(auth.user.id, parsed.data);
  return NextResponse.json({ goal }, { status: 201 });
}
