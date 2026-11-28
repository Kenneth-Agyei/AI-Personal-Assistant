import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { MissionService } from '@/modules/missions/service';

const addMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

const patchMilestoneSchema = z.object({
  milestoneId: z.string().trim().min(1),
  status: z.enum(['pending', 'in_progress', 'completed']),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, addMilestoneSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await params;
  const milestone = new MissionService(db).addMilestone(auth.user.id, id, parsed.data.title);
  if (!milestone) return jsonError('Mission not found', 'NOT_FOUND', 404);
  return NextResponse.json({ milestone }, { status: 201 });
}

export async function PATCH(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, patchMilestoneSchema);
  if (!parsed.ok) return parsed.response;

  const updated = new MissionService(db).updateMilestoneStatus(
    auth.user.id,
    parsed.data.milestoneId,
    parsed.data.status,
  );
  if (!updated) return jsonError('Milestone not found', 'NOT_FOUND', 404);
  return NextResponse.json({ milestone: updated });
}
