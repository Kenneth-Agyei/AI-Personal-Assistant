import { randomUUID } from 'crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { goals, habits, tasks } from '@/db/schema';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type GoalStatus = 'active' | 'completed' | 'archived';
export type HabitFrequency = 'daily' | 'weekly' | 'monthly';

export class ProductivityService {
  constructor(private readonly db: AssistantDatabase) {}

  createTask(
    userId: string,
    input: {
      title: string;
      description?: string | null;
      priority?: TaskPriority;
      status?: TaskStatus;
      deadline?: number | null;
    },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      description: input.description ?? null,
      priority: input.priority ?? ('medium' as const),
      status: input.status ?? ('pending' as const),
      deadline: input.deadline ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(tasks).values(record).run();
    return record;
  }

  listTasks(userId: string, status?: TaskStatus, limit = 50) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const conditions = [eq(tasks.userId, userId)];
    if (status) {
      conditions.push(eq(tasks.status, status));
    }
    return this.db
      .select()
      .from(tasks)
      .where(and(...conditions))
      .orderBy(desc(tasks.createdAt))
      .limit(safeLimit)
      .all();
  }

  getTaskById(id: string, userId: string) {
    return (
      this.db
        .select()
        .from(tasks)
        .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
        .get() ?? null
    );
  }

  updateTask(
    id: string,
    userId: string,
    input: Partial<{
      title: string;
      description: string | null;
      priority: TaskPriority;
      status: TaskStatus;
      deadline: number | null;
    }>,
  ) {
    const existing = this.getTaskById(id, userId);
    if (!existing) return null;

    const patch: Partial<typeof tasks.$inferInsert> = { updatedAt: Date.now() };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.description !== undefined) patch.description = input.description;
    if (input.priority !== undefined) patch.priority = input.priority;
    if (input.status !== undefined) patch.status = input.status;
    if (input.deadline !== undefined) patch.deadline = input.deadline;

    this.db
      .update(tasks)
      .set(patch)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .run();
    return this.getTaskById(id, userId);
  }

  deleteTask(id: string, userId: string): boolean {
    const res = this.db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
      .run();
    return res.changes > 0;
  }

  createGoal(
    userId: string,
    input: {
      title: string;
      description?: string | null;
      targetDate?: number | null;
      status?: GoalStatus;
      progress?: number;
    },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      description: input.description ?? null,
      targetDate: input.targetDate ?? null,
      status: input.status ?? ('active' as const),
      progress: Math.min(Math.max(input.progress ?? 0, 0), 1),
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(goals).values(record).run();
    return record;
  }

  listGoals(userId: string) {
    return this.db
      .select()
      .from(goals)
      .where(eq(goals.userId, userId))
      .orderBy(desc(goals.createdAt))
      .all();
  }

  updateGoal(
    id: string,
    userId: string,
    input: Partial<{
      title: string;
      description: string | null;
      targetDate: number | null;
      status: GoalStatus;
      progress: number;
    }>,
  ) {
    const existing = this.db
      .select()
      .from(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .get();
    if (!existing) return null;

    const patch: Partial<typeof goals.$inferInsert> = { updatedAt: Date.now() };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.description !== undefined) patch.description = input.description;
    if (input.targetDate !== undefined) patch.targetDate = input.targetDate;
    if (input.status !== undefined) patch.status = input.status;
    if (input.progress !== undefined) patch.progress = Math.min(Math.max(input.progress, 0), 1);

    this.db
      .update(goals)
      .set(patch)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .run();
    return (
      this.db
        .select()
        .from(goals)
        .where(and(eq(goals.id, id), eq(goals.userId, userId)))
        .get() ?? null
    );
  }

  deleteGoal(id: string, userId: string): boolean {
    const res = this.db
      .delete(goals)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .run();
    return res.changes > 0;
  }

  createHabit(
    userId: string,
    input: { title: string; frequency?: HabitFrequency; streak?: number },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      frequency: input.frequency ?? ('daily' as const),
      streak: Math.max(input.streak ?? 0, 0),
      lastCompletedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(habits).values(record).run();
    return record;
  }

  listHabits(userId: string) {
    return this.db
      .select()
      .from(habits)
      .where(eq(habits.userId, userId))
      .orderBy(desc(habits.createdAt))
      .all();
  }

  updateHabit(
    id: string,
    userId: string,
    input: Partial<{
      title: string;
      frequency: HabitFrequency;
      streak: number;
      lastCompletedAt: number | null;
    }>,
  ) {
    const existing = this.db
      .select()
      .from(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, userId)))
      .get();
    if (!existing) return null;

    const patch: Partial<typeof habits.$inferInsert> = { updatedAt: Date.now() };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.frequency !== undefined) patch.frequency = input.frequency;
    if (input.streak !== undefined) patch.streak = Math.max(input.streak, 0);
    if (input.lastCompletedAt !== undefined) patch.lastCompletedAt = input.lastCompletedAt;

    this.db
      .update(habits)
      .set(patch)
      .where(and(eq(habits.id, id), eq(habits.userId, userId)))
      .run();
    return (
      this.db
        .select()
        .from(habits)
        .where(and(eq(habits.id, id), eq(habits.userId, userId)))
        .get() ?? null
    );
  }

  deleteHabit(id: string, userId: string): boolean {
    const res = this.db
      .delete(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, userId)))
      .run();
    return res.changes > 0;
  }
}
