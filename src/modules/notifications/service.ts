import { randomUUID } from 'crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { notifications } from '@/db/schema';

export type NotificationPriority = 'critical' | 'important' | 'normal' | 'low';

export class NotificationService {
  constructor(private readonly db: AssistantDatabase) {}

  createNotification(
    userId: string,
    input: {
      title: string;
      body: string;
      priority?: NotificationPriority;
      channel?: 'in_app' | 'email' | 'push';
    },
  ) {
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      body: input.body.trim(),
      priority: input.priority ?? ('normal' as const),
      channel: input.channel ?? ('in_app' as const),
      readAt: null,
      createdAt: Date.now(),
    };
    this.db.insert(notifications).values(record).run();
    return record;
  }

  listNotifications(userId: string, unreadOnly = false, limit = 50) {
    const conditions = [eq(notifications.userId, userId)];
    if (unreadOnly) {
      conditions.push(isNull(notifications.readAt));
    }
    return this.db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(Math.min(Math.max(limit, 1), 100))
      .all();
  }

  markRead(id: string, userId: string): boolean {
    const res = this.db
      .update(notifications)
      .set({ readAt: Date.now() })
      .where(
        and(
          eq(notifications.id, id),
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
        ),
      )
      .run();
    return res.changes > 0;
  }

  markAllRead(userId: string): number {
    const res = this.db
      .update(notifications)
      .set({ readAt: Date.now() })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
      .run();
    return res.changes;
  }

  deleteNotification(id: string, userId: string): boolean {
    const res = this.db
      .delete(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .run();
    return res.changes > 0;
  }
}
