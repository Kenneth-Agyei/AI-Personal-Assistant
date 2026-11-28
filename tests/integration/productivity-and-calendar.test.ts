import { randomUUID } from 'crypto';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, type DatabaseHandle } from '@/db';
import { users } from '@/db/schema';
import { CalendarService } from '@/modules/calendar/service';
import { deleteUserAccount, exportUserData } from '@/modules/privacy/service';
import { ProductivityService } from '@/modules/productivity/service';

const tempDirs: string[] = [];
const handles: DatabaseHandle[] = [];

function setupDb(): DatabaseHandle {
  const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-prod-'));
  tempDirs.push(dir);
  const handle = openDatabase(join(dir, 'test.db'), { migrate: true });
  handles.push(handle);
  return handle;
}

function seedUser(handle: DatabaseHandle, email: string): string {
  const id = randomUUID();
  const now = Date.now();
  handle.db
    .insert(users)
    .values({
      id,
      email,
      passwordHash: 'scrypt$test$test',
      name: 'User',
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return id;
}

afterEach(() => {
  for (const h of handles.splice(0)) h.sqlite.close();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('Productivity, Calendar, and Privacy', () => {
  it('manages tasks, goals, and habits with user isolation', async () => {
    const handle = setupDb();
    const userA = await seedUser(handle, 'p1@example.com');
    const userB = await seedUser(handle, 'p2@example.com');
    const svc = new ProductivityService(handle.db);

    const task = svc.createTask(userA, { title: 'Write Phase 4 tests', priority: 'high' });
    expect(svc.listTasks(userA)).toHaveLength(1);
    expect(svc.listTasks(userB)).toHaveLength(0);
    expect(svc.updateTask(task.id, userB, { status: 'completed' })).toBeNull();

    const updated = svc.updateTask(task.id, userA, { status: 'completed' });
    expect(updated?.status).toBe('completed');

    const goal = svc.createGoal(userA, { title: 'Ship MVP', progress: 0.4 });
    expect(svc.updateGoal(goal.id, userA, { progress: 0.8 })?.progress).toBe(0.8);

    const habit = svc.createHabit(userA, { title: 'Daily review', frequency: 'daily' });
    expect(svc.updateHabit(habit.id, userA, { streak: 5 })?.streak).toBe(5);
  });

  it('detects calendar event overlaps and manages reminders', async () => {
    const handle = setupDb();
    const userA = await seedUser(handle, 'cal@example.com');
    const svc = new CalendarService(handle.db);

    const t1 = Date.parse('2026-12-01T10:00:00Z');
    const t2 = Date.parse('2026-12-01T11:00:00Z');
    const event = svc.createEvent(userA, { title: 'Design sync', startTime: t1, endTime: t2 });

    // Overlapping window detects conflict
    const overlap = svc.checkConflicts(
      userA,
      Date.parse('2026-12-01T10:30:00Z'),
      Date.parse('2026-12-01T11:30:00Z'),
    );
    expect(overlap).toHaveLength(1);

    // Excluding self yields zero conflicts
    expect(svc.checkConflicts(userA, t1, t2, event.id)).toHaveLength(0);

    // Invalid time window rejected
    expect(() => svc.createEvent(userA, { title: 'Bad', startTime: t2, endTime: t1 })).toThrow();

    const rem = svc.createReminder(userA, { title: 'Submit report', reminderTime: t1 });
    expect(svc.updateReminder(rem.id, userA, { completed: true })?.completed).toBe(true);
  });

  it('exports user data and cascades deletion on account delete', async () => {
    const handle = setupDb();
    const userA = await seedUser(handle, 'privacy@example.com');
    new ProductivityService(handle.db).createTask(userA, { title: 'Private task' });

    const exported = exportUserData(handle.db, userA);
    expect(exported.user?.email).toBe('privacy@example.com');
    expect(exported.tasks).toHaveLength(1);

    expect(deleteUserAccount(handle.db, userA)).toBe(true);
    expect(new ProductivityService(handle.db).listTasks(userA)).toHaveLength(0);
  });
});
