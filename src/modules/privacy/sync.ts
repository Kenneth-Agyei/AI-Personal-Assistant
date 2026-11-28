import type Database from 'better-sqlite3';
import { z } from 'zod';
import type { AssistantDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { CommunicationService } from '@/modules/communication/service';
import { LearningService } from '@/modules/learning/service';
import { MemoryService } from '@/modules/memory/service';
import { ProductivityService } from '@/modules/productivity/service';

export const syncSnapshotSchema = z.object({
  memories: z
    .array(
      z.object({
        category: z
          .enum([
            'fact',
            'preference',
            'person',
            'project',
            'goal',
            'event',
            'habit',
            'decision',
            'context',
          ])
          .optional(),
        content: z.string().trim().min(1).max(2000),
        privacyLevel: z.enum(['private', 'standard', 'sensitive']).optional(),
      }),
    )
    .max(200)
    .optional(),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        description: z.string().trim().max(2000).nullable().optional(),
        priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
      }),
    )
    .max(200)
    .optional(),
  people: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        relationship: z.string().trim().max(80).optional(),
        email: z.string().trim().email().max(200).nullable().optional(),
        phone: z.string().trim().max(40).nullable().optional(),
        birthday: z.string().trim().max(20).nullable().optional(),
      }),
    )
    .max(200)
    .optional(),
  flashcards: z
    .array(
      z.object({
        front: z.string().trim().min(1).max(1000),
        back: z.string().trim().min(1).max(2000),
      }),
    )
    .max(200)
    .optional(),
});

/**
 * Reconciles a portable JSON snapshot into the authenticated user's local SQLite workspace
 * while skipping exact duplicates cleanly.
 */
export function importUserSnapshot(
  db: AssistantDatabase,
  sqlite: Database.Database,
  userId: string,
  sessionId: string,
  payload: z.infer<typeof syncSnapshotSchema>,
) {
  const memSvc = new MemoryService(db, sqlite);
  const prodSvc = new ProductivityService(db);
  const commSvc = new CommunicationService(db);
  const learnSvc = new LearningService(db);

  let importedMemories = 0;
  for (const item of payload.memories ?? []) {
    if (!memSvc.detectDuplicate(userId, item.content)) {
      memSvc.createMemory(userId, {
        category: item.category ?? 'fact',
        content: item.content,
        privacyLevel: item.privacyLevel ?? 'standard',
        source: 'sync_import',
      });
      importedMemories++;
    }
  }

  const existingTaskTitles = new Set(
    prodSvc.listTasks(userId, undefined, 200).map((t) => t.title.trim().toLowerCase()),
  );
  let importedTasks = 0;
  for (const t of payload.tasks ?? []) {
    if (!existingTaskTitles.has(t.title.trim().toLowerCase())) {
      prodSvc.createTask(userId, {
        title: t.title,
        description: t.description ?? undefined,
        priority: t.priority ?? 'medium',
      });
      existingTaskTitles.add(t.title.trim().toLowerCase());
      importedTasks++;
    }
  }

  const existingPeople = new Set(
    commSvc.listPeople(userId).map((p) => p.name.trim().toLowerCase()),
  );
  let importedPeople = 0;
  for (const p of payload.people ?? []) {
    if (!existingPeople.has(p.name.trim().toLowerCase())) {
      commSvc.createPerson(userId, p);
      existingPeople.add(p.name.trim().toLowerCase());
      importedPeople++;
    }
  }

  const existingCards = new Set(
    learnSvc.listFlashcards(userId).map((c) => c.front.trim().toLowerCase()),
  );
  let importedFlashcards = 0;
  for (const c of payload.flashcards ?? []) {
    if (!existingCards.has(c.front.trim().toLowerCase())) {
      learnSvc.createFlashcard(userId, c);
      existingCards.add(c.front.trim().toLowerCase());
      importedFlashcards++;
    }
  }

  const summary = { importedMemories, importedTasks, importedPeople, importedFlashcards };
  recordAuditEvent(db, {
    userId,
    sessionId,
    action: 'privacy.sync_import',
    resourceType: 'user_snapshot',
    status: 'executed',
    metadata: summary,
  });
  return summary;
}
