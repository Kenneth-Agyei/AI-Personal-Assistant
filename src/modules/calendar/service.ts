import { randomUUID } from 'crypto';
import { and, asc, eq, gt, gte, lt, lte, ne } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { calendarEvents, reminders } from '@/db/schema';

export type EventStatus = 'confirmed' | 'tentative' | 'cancelled';

export class CalendarService {
  constructor(private readonly db: AssistantDatabase) {}

  createEvent(
    userId: string,
    input: {
      title: string;
      description?: string | null;
      startTime: number;
      endTime: number;
      timezone?: string;
      location?: string | null;
      status?: EventStatus;
    },
  ) {
    if (input.endTime <= input.startTime) {
      throw new Error('Event endTime must be after startTime');
    }
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      connectionId: null,
      title: input.title.trim(),
      description: input.description ?? null,
      startTime: input.startTime,
      endTime: input.endTime,
      timezone: input.timezone ?? 'UTC',
      location: input.location ?? null,
      status: input.status ?? ('confirmed' as const),
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(calendarEvents).values(record).run();
    return record;
  }

  listEvents(userId: string, options: { start?: number; end?: number; limit?: number } = {}) {
    const safeLimit = Math.min(Math.max(options.limit ?? 100, 1), 200);
    const conditions = [eq(calendarEvents.userId, userId)];
    if (options.start !== undefined) {
      conditions.push(gte(calendarEvents.startTime, options.start));
    }
    if (options.end !== undefined) {
      conditions.push(lte(calendarEvents.endTime, options.end));
    }
    return this.db
      .select()
      .from(calendarEvents)
      .where(and(...conditions))
      .orderBy(asc(calendarEvents.startTime))
      .limit(safeLimit)
      .all();
  }

  getEventById(id: string, userId: string) {
    return (
      this.db
        .select()
        .from(calendarEvents)
        .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)))
        .get() ?? null
    );
  }

  updateEvent(
    id: string,
    userId: string,
    input: Partial<{
      title: string;
      description: string | null;
      startTime: number;
      endTime: number;
      timezone: string;
      location: string | null;
      status: EventStatus;
    }>,
  ) {
    const existing = this.getEventById(id, userId);
    if (!existing) return null;

    const nextStart = input.startTime ?? existing.startTime;
    const nextEnd = input.endTime ?? existing.endTime;
    if (nextEnd <= nextStart) {
      throw new Error('Event endTime must be after startTime');
    }

    const patch: Partial<typeof calendarEvents.$inferInsert> = { updatedAt: Date.now() };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.description !== undefined) patch.description = input.description;
    if (input.startTime !== undefined) patch.startTime = input.startTime;
    if (input.endTime !== undefined) patch.endTime = input.endTime;
    if (input.timezone !== undefined) patch.timezone = input.timezone;
    if (input.location !== undefined) patch.location = input.location;
    if (input.status !== undefined) patch.status = input.status;

    this.db
      .update(calendarEvents)
      .set(patch)
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)))
      .run();
    return this.getEventById(id, userId);
  }

  deleteEvent(id: string, userId: string): boolean {
    const res = this.db
      .delete(calendarEvents)
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)))
      .run();
    return res.changes > 0;
  }

  checkConflicts(userId: string, startTime: number, endTime: number, excludeId?: string) {
    const conditions = [
      eq(calendarEvents.userId, userId),
      ne(calendarEvents.status, 'cancelled'),
      lt(calendarEvents.startTime, endTime),
      gt(calendarEvents.endTime, startTime),
    ];
    if (excludeId) {
      conditions.push(ne(calendarEvents.id, excludeId));
    }
    return this.db
      .select()
      .from(calendarEvents)
      .where(and(...conditions))
      .orderBy(asc(calendarEvents.startTime))
      .all();
  }

  createReminder(
    userId: string,
    input: { title: string; reminderTime: number; completed?: boolean },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      reminderTime: input.reminderTime,
      completed: input.completed ?? false,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(reminders).values(record).run();
    return record;
  }

  listReminders(userId: string, completed?: boolean) {
    const conditions = [eq(reminders.userId, userId)];
    if (completed !== undefined) {
      conditions.push(eq(reminders.completed, completed));
    }
    return this.db
      .select()
      .from(reminders)
      .where(and(...conditions))
      .orderBy(asc(reminders.reminderTime))
      .all();
  }

  updateReminder(
    id: string,
    userId: string,
    input: Partial<{ title: string; reminderTime: number; completed: boolean }>,
  ) {
    const existing = this.db
      .select()
      .from(reminders)
      .where(and(eq(reminders.id, id), eq(reminders.userId, userId)))
      .get();
    if (!existing) return null;

    const patch: Partial<typeof reminders.$inferInsert> = { updatedAt: Date.now() };
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.reminderTime !== undefined) patch.reminderTime = input.reminderTime;
    if (input.completed !== undefined) patch.completed = input.completed;

    this.db
      .update(reminders)
      .set(patch)
      .where(and(eq(reminders.id, id), eq(reminders.userId, userId)))
      .run();
    return (
      this.db
        .select()
        .from(reminders)
        .where(and(eq(reminders.id, id), eq(reminders.userId, userId)))
        .get() ?? null
    );
  }

  deleteReminder(id: string, userId: string): boolean {
    const res = this.db
      .delete(reminders)
      .where(and(eq(reminders.id, id), eq(reminders.userId, userId)))
      .run();
    return res.changes > 0;
  }
}
