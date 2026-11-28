import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { LearningService } from '@/modules/learning/service';

const reviewSchema = z.object({
  remembered: z.boolean(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, reviewSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await params;
  const card = new LearningService(db).reviewFlashcard(auth.user.id, id, parsed.data.remembered);
  if (!card) return jsonError('Flashcard not found', 'NOT_FOUND', 404);
  return NextResponse.json({ flashcard: card });
}
