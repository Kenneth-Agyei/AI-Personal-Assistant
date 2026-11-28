import { randomUUID } from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { missionMilestones, missions } from '@/db/schema';

export class MissionService {
  constructor(private readonly db: AssistantDatabase) {}

  createMission(
    userId: string,
    input: { title: string; outcome: string; targetDate?: number | null },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      outcome: input.outcome.trim(),
      status: 'active' as const,
      progress: 0,
      targetDate: input.targetDate ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(missions).values(record).run();
    return record;
  }

  listMissions(userId: string) {
    const allMissions = this.db
      .select()
      .from(missions)
      .where(eq(missions.userId, userId))
      .orderBy(desc(missions.updatedAt))
      .all();

    return allMissions.map((m) => ({
      ...m,
      milestones: this.db
        .select()
        .from(missionMilestones)
        .where(and(eq(missionMilestones.missionId, m.id), eq(missionMilestones.userId, userId)))
        .orderBy(asc(missionMilestones.orderIndex))
        .all(),
    }));
  }

  addMilestone(userId: string, missionId: string, title: string) {
    const mission = this.db
      .select()
      .from(missions)
      .where(and(eq(missions.id, missionId), eq(missions.userId, userId)))
      .get();
    if (!mission) return null;

    const existing = this.db
      .select()
      .from(missionMilestones)
      .where(eq(missionMilestones.missionId, missionId))
      .all();

    const milestone = {
      id: randomUUID(),
      missionId,
      userId,
      title: title.trim(),
      status: 'pending' as const,
      orderIndex: existing.length,
      createdAt: Date.now(),
    };
    this.db.insert(missionMilestones).values(milestone).run();
    this.recomputeProgress(missionId, userId);
    return milestone;
  }

  updateMilestoneStatus(
    userId: string,
    milestoneId: string,
    status: 'pending' | 'in_progress' | 'completed',
  ) {
    const row = this.db
      .select()
      .from(missionMilestones)
      .where(and(eq(missionMilestones.id, milestoneId), eq(missionMilestones.userId, userId)))
      .get();
    if (!row) return null;

    this.db
      .update(missionMilestones)
      .set({ status })
      .where(eq(missionMilestones.id, milestoneId))
      .run();

    this.recomputeProgress(row.missionId, userId);
    return { ...row, status };
  }

  private recomputeProgress(missionId: string, userId: string) {
    const items = this.db
      .select()
      .from(missionMilestones)
      .where(and(eq(missionMilestones.missionId, missionId), eq(missionMilestones.userId, userId)))
      .all();

    const progress =
      items.length === 0
        ? 0
        : Math.round((items.filter((i) => i.status === 'completed').length / items.length) * 100) /
          100;

    this.db
      .update(missions)
      .set({
        progress,
        status: progress >= 1 && items.length > 0 ? 'completed' : 'active',
        updatedAt: Date.now(),
      })
      .where(and(eq(missions.id, missionId), eq(missions.userId, userId)))
      .run();
  }

  deleteMission(id: string, userId: string): boolean {
    const res = this.db
      .delete(missions)
      .where(and(eq(missions.id, id), eq(missions.userId, userId)))
      .run();
    return res.changes > 0;
  }
}
