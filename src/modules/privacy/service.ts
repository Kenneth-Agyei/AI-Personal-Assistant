import { desc, eq, inArray } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import {
  approvals,
  auditEvents,
  calendarEvents,
  conversations,
  files,
  goals,
  habits,
  memories,
  messages,
  modelConfigs,
  notifications,
  providerConsents,
  reminders,
  researchSessions,
  researchSources,
  tasks,
  users,
} from '@/db/schema';

/**
 * Exports all personal data owned by the authenticated user (excluding secrets/hashes).
 */
export function exportUserData(db: AssistantDatabase, userId: string) {
  const user = db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get();

  const userConversations = db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.updatedAt))
    .all();

  const convIds = userConversations.map((c) => c.id);
  const userMessages =
    convIds.length > 0
      ? db.select().from(messages).where(inArray(messages.conversationId, convIds)).all()
      : [];

  return {
    exportedAt: new Date().toISOString(),
    user,
    modelConfig:
      db.select().from(modelConfigs).where(eq(modelConfigs.userId, userId)).get() ?? null,
    providerConsents: db
      .select()
      .from(providerConsents)
      .where(eq(providerConsents.userId, userId))
      .all(),
    conversations: userConversations,
    messages: userMessages,
    memories: db.select().from(memories).where(eq(memories.userId, userId)).all(),
    tasks: db.select().from(tasks).where(eq(tasks.userId, userId)).all(),
    goals: db.select().from(goals).where(eq(goals.userId, userId)).all(),
    habits: db.select().from(habits).where(eq(habits.userId, userId)).all(),
    calendarEvents: db.select().from(calendarEvents).where(eq(calendarEvents.userId, userId)).all(),
    reminders: db.select().from(reminders).where(eq(reminders.userId, userId)).all(),
    files: db.select().from(files).where(eq(files.userId, userId)).all(),
    researchSessions: db
      .select()
      .from(researchSessions)
      .where(eq(researchSessions.userId, userId))
      .all(),
    researchSources: db
      .select()
      .from(researchSources)
      .where(eq(researchSources.userId, userId))
      .all(),
    notifications: db.select().from(notifications).where(eq(notifications.userId, userId)).all(),
    approvals: db.select().from(approvals).where(eq(approvals.userId, userId)).all(),
    auditEvents: db.select().from(auditEvents).where(eq(auditEvents.userId, userId)).all(),
  };
}

/**
 * Permanently deletes a user account and all cascade-owned records.
 */
export function deleteUserAccount(db: AssistantDatabase, userId: string): boolean {
  const res = db.delete(users).where(eq(users.id, userId)).run();
  return res.changes > 0;
}
