import { randomUUID } from 'crypto';
import { and, asc, desc, eq, lte } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { flashcards, studyPlans } from '@/db/schema';

export class LearningService {
  constructor(private readonly db: AssistantDatabase) {}

  createStudyPlan(
    userId: string,
    input: { title: string; topic: string; targetDate?: number | null },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      topic: input.topic.trim(),
      targetDate: input.targetDate ?? null,
      progress: 0,
      weakTopicsJson: '[]',
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(studyPlans).values(record).run();
    return record;
  }

  listStudyPlans(userId: string) {
    return this.db
      .select()
      .from(studyPlans)
      .where(eq(studyPlans.userId, userId))
      .orderBy(desc(studyPlans.updatedAt))
      .all();
  }

  createFlashcard(userId: string, input: { planId?: string | null; front: string; back: string }) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      planId: input.planId ?? null,
      userId,
      front: input.front.trim(),
      back: input.back.trim(),
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt: now,
      createdAt: now,
    };
    this.db.insert(flashcards).values(record).run();
    return record;
  }

  listFlashcards(userId: string) {
    return this.db
      .select()
      .from(flashcards)
      .where(eq(flashcards.userId, userId))
      .orderBy(asc(flashcards.nextReviewAt))
      .all();
  }

  getDueFlashcards(userId: string, now = Date.now()) {
    return this.db
      .select()
      .from(flashcards)
      .where(and(eq(flashcards.userId, userId), lte(flashcards.nextReviewAt, now)))
      .orderBy(asc(flashcards.nextReviewAt))
      .all();
  }

  /**
   * Updates spaced-repetition schedule using SM-2-inspired intervals.
   */
  reviewFlashcard(userId: string, cardId: string, remembered: boolean, now = Date.now()) {
    const card = this.db
      .select()
      .from(flashcards)
      .where(and(eq(flashcards.id, cardId), eq(flashcards.userId, userId)))
      .get();
    if (!card) return null;

    const repetitions = remembered ? card.repetitions + 1 : 0;
    const intervalDays = !remembered
      ? 1
      : repetitions === 1
        ? 1
        : repetitions === 2
          ? 6
          : Math.min(90, Math.round(card.intervalDays * 2.2));
    const nextReviewAt = now + intervalDays * 24 * 60 * 60 * 1000;

    this.db
      .update(flashcards)
      .set({ repetitions, intervalDays, nextReviewAt })
      .where(and(eq(flashcards.id, cardId), eq(flashcards.userId, userId)))
      .run();

    return { ...card, repetitions, intervalDays, nextReviewAt };
  }
}
