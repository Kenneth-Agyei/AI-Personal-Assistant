import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { LearningService } from '@/modules/learning/service';

const createLearningSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('plan'),
    title: z.string().trim().min(1).max(160),
    topic: z.string().trim().min(1).max(160),
    targetDate: z.number().int().nullable().optional(),
  }),
  z.object({
    kind: z.literal('flashcard'),
    planId: z.string().trim().min(1).nullable().optional(),
    front: z.string().trim().min(1).max(1000),
    back: z.string().trim().min(1).max(2000),
  }),
]);

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const svc = new LearningService(db);
  return NextResponse.json({
    plans: svc.listStudyPlans(auth.user.id),
    flashcards: svc.listFlashcards(auth.user.id),
    dueFlashcards: svc.getDueFlashcards(auth.user.id),
  });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createLearningSchema);
  if (!parsed.ok) return parsed.response;

  const svc = new LearningService(db);
  if (parsed.data.kind === 'plan') {
    const plan = svc.createStudyPlan(auth.user.id, parsed.data);
    return NextResponse.json({ plan }, { status: 201 });
  }

  const flashcard = svc.createFlashcard(auth.user.id, parsed.data);
  return NextResponse.json({ flashcard }, { status: 201 });
}
