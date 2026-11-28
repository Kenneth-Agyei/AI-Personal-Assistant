import { desc, eq, inArray } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import {
  agentRuns,
  approvals,
  auditEvents,
  automationRuns,
  automations,
  calendarEvents,
  conversations,
  files,
  financeBills,
  financeBudgets,
  financeSavingsGoals,
  financeTransactions,
  flashcards,
  goals,
  habits,
  memories,
  messageDrafts,
  messages,
  missionMilestones,
  missions,
  modelConfigs,
  notifications,
  people,
  providerConsents,
  reminders,
  repositories,
  researchSessions,
  researchSources,
  semanticVectors,
  studyPlans,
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
    people: db.select().from(people).where(eq(people.userId, userId)).all(),
    messageDrafts: db.select().from(messageDrafts).where(eq(messageDrafts.userId, userId)).all(),
    missions: db.select().from(missions).where(eq(missions.userId, userId)).all(),
    missionMilestones: db
      .select()
      .from(missionMilestones)
      .where(eq(missionMilestones.userId, userId))
      .all(),
    automations: db.select().from(automations).where(eq(automations.userId, userId)).all(),
    automationRuns: db.select().from(automationRuns).where(eq(automationRuns.userId, userId)).all(),
    agentRuns: db.select().from(agentRuns).where(eq(agentRuns.userId, userId)).all(),
    studyPlans: db.select().from(studyPlans).where(eq(studyPlans.userId, userId)).all(),
    flashcards: db.select().from(flashcards).where(eq(flashcards.userId, userId)).all(),
    repositories: db.select().from(repositories).where(eq(repositories.userId, userId)).all(),
    semanticVectors: db
      .select()
      .from(semanticVectors)
      .where(eq(semanticVectors.userId, userId))
      .all(),
    financeTransactions: db
      .select()
      .from(financeTransactions)
      .where(eq(financeTransactions.userId, userId))
      .all(),
    financeBudgets: db.select().from(financeBudgets).where(eq(financeBudgets.userId, userId)).all(),
    financeBills: db.select().from(financeBills).where(eq(financeBills.userId, userId)).all(),
    financeSavingsGoals: db
      .select()
      .from(financeSavingsGoals)
      .where(eq(financeSavingsGoals.userId, userId))
      .all(),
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
