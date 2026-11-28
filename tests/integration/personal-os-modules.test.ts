import { randomUUID } from 'crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, type DatabaseHandle } from '@/db';
import { users } from '@/db/schema';
import { createSession } from '@/core/security/session';
import { TOOL_REGISTRY, executeApprovedTool } from '@/core/tools/registry';
import { AGENT_DIRECTORY, AgentOrchestratorService } from '@/modules/agents/service';
import { AutomationService } from '@/modules/automations/service';
import { CommunicationService } from '@/modules/communication/service';
import { DeveloperService } from '@/modules/developer/service';
import { FinanceService } from '@/modules/finance/service';
import { LearningService } from '@/modules/learning/service';
import { MissionService } from '@/modules/missions/service';
import { exportUserData } from '@/modules/privacy/service';
import { ProactiveService } from '@/modules/proactive/service';
import { ProductivityService } from '@/modules/productivity/service';

const tempDirs: string[] = [];
const handles: DatabaseHandle[] = [];

function setupDb(): { handle: DatabaseHandle; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-pos-'));
  tempDirs.push(dir);
  const handle = openDatabase(join(dir, 'test.db'), { migrate: true });
  handles.push(handle);
  return { handle, dir };
}

function seedUser(handle: DatabaseHandle, email: string): { userId: string; sessionId: string } {
  const userId = randomUUID();
  const now = Date.now();
  handle.db
    .insert(users)
    .values({
      id: userId,
      email,
      passwordHash: 'scrypt$salt$hash',
      name: 'Personal OS User',
      createdAt: now,
      updatedAt: now,
    })
    .run();
  const { sessionId } = createSession(handle.db, userId);
  return { userId, sessionId };
}

afterEach(() => {
  for (const h of handles.splice(0)) h.sqlite.close();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('Personal OS Phase 7.3+ modules integration', () => {
  it('detects upcoming birthdays and generates non-sending drafts with user isolation', () => {
    const { handle } = setupDb();
    const alice = seedUser(handle, 'alice@example.com');
    const bob = seedUser(handle, 'bob@example.com');
    const comm = new CommunicationService(handle.db);

    const refNow = new Date(2026, 4, 10); // May 10, 2026
    const person = comm.createPerson(alice.userId, {
      name: 'Sam',
      relationship: 'friend',
      email: 'sam@example.com',
      phone: '+15550100',
      birthday: '1994-05-15',
    });

    const upcoming = comm.getUpcomingBirthdays(alice.userId, 10, refNow);
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].daysUntil).toBe(5);
    expect(comm.getUpcomingBirthdays(bob.userId, 10, refNow)).toHaveLength(0);

    const draft = comm.draftBirthdayMessage(alice.userId, person.id, 'email');
    expect(draft).not.toBeNull();
    expect(draft?.status).toBe('draft');
    expect(draft?.subject).toContain('Sam');
    expect(comm.listDrafts(alice.userId)).toHaveLength(1);
    expect(comm.listDrafts(bob.userId)).toHaveLength(0);
  });

  it('tracks missions and recomputes milestone progress automatically', () => {
    const { handle } = setupDb();
    const { userId } = seedUser(handle, 'mission@example.com');
    const missions = new MissionService(handle.db);

    const mission = missions.createMission(userId, {
      title: 'Launch Beta',
      outcome: 'Ship tested personal OS beta locally',
    });
    const m1 = missions.addMilestone(userId, mission.id, 'Verify tests');
    const m2 = missions.addMilestone(userId, mission.id, 'Write guide');
    expect(m1 && m2).toBeTruthy();

    missions.updateMilestoneStatus(userId, m1!.id, 'completed');
    let list = missions.listMissions(userId);
    expect(list[0].progress).toBe(0.5);
    expect(list[0].status).toBe('active');

    missions.updateMilestoneStatus(userId, m2!.id, 'completed');
    list = missions.listMissions(userId);
    expect(list[0].progress).toBe(1);
    expect(list[0].status).toBe('completed');
  });

  it('routes automations through Tool Gateway with dry-run simulation and Tier-2 approvals', async () => {
    const { handle } = setupDb();
    const { userId, sessionId } = seedUser(handle, 'auto@example.com');
    const autoSvc = new AutomationService(handle.db, handle.sqlite);

    expect(TOOL_REGISTRY.has('task_create')).toBe(true);
    const rule = autoSvc.createAutomation(userId, {
      name: 'Overdue follow-up task',
      triggerType: 'task_overdue',
      conditionSummary: 'When tasks become overdue, propose a triage task',
      actionTool: 'task_create',
      actionArgs: { title: 'Review overdue tasks', priority: 'high' },
    });

    const dry = await autoSvc.runAutomation(userId, sessionId, rule.id, 'dry_run');
    expect(dry?.run.status).toBe('simulated');
    expect(dry?.gateway.ok).toBe(true);

    const live = await autoSvc.runAutomation(userId, sessionId, rule.id, 'live');
    expect(live?.run.status).toBe('approval_required');
    expect(live?.run.approvalId).toBeTruthy();
  });

  it('runs bounded specialist agents and logs runs to audit log', () => {
    const { handle } = setupDb();
    const { userId, sessionId } = seedUser(handle, 'agent@example.com');
    new ProductivityService(handle.db).createTask(userId, {
      title: 'Prepare architecture notes',
      priority: 'high',
    });

    const orchestrator = new AgentOrchestratorService(handle.db, handle.sqlite);
    expect(AGENT_DIRECTORY.length).toBeGreaterThanOrEqual(8);

    const run = orchestrator.runAgent(userId, sessionId, 'productivity', 'Summarize open tasks');
    expect(run.status).toBe('completed');
    expect(run.outputSummary).toContain('Prepare architecture notes');
    expect(orchestrator.listRuns(userId)).toHaveLength(1);
  });

  it('schedules spaced repetition flashcards, bounded repo inspection, finance overview, and proactive briefing', async () => {
    const { handle, dir } = setupDb();
    const { userId, sessionId } = seedUser(handle, 'full@example.com');

    const learn = new LearningService(handle.db);
    const plan = learn.createStudyPlan(userId, { title: 'TypeScript Mastery', topic: 'Types' });
    const card = learn.createFlashcard(userId, {
      planId: plan.id,
      front: 'What does `satisfies` do?',
      back: 'Validates type compatibility without widening literal inference.',
    });
    const t0 = Date.now();
    expect(learn.getDueFlashcards(userId, t0)).toHaveLength(1);
    const reviewed = learn.reviewFlashcard(userId, card.id, true, t0);
    expect(reviewed?.repetitions).toBe(1);
    expect(reviewed?.intervalDays).toBe(1);
    expect(learn.getDueFlashcards(userId, t0 + 1000)).toHaveLength(0);

    const dev = new DeveloperService(handle.db);
    writeFileSync(join(dir, 'README.md'), '# Test Repo\n');
    const repo = dev.registerRepository(userId, { name: 'local-tmp', localPath: dir });
    const inspected = dev.inspectRepositoryEntries(userId, repo.id);
    expect(inspected?.entries.some((e) => e.name === 'README.md')).toBe(true);

    const fin = new FinanceService(handle.db);
    fin.addTransaction(userId, {
      kind: 'income',
      category: 'Salary',
      amountCents: 200000,
      description: 'Monthly pay',
    });
    fin.addTransaction(userId, {
      kind: 'expense',
      category: 'Groceries',
      amountCents: 4500,
      description: 'Market',
    });
    fin.createBudget(userId, { category: 'Groceries', limitCents: 30000 });
    const bill = fin.createBill(userId, {
      name: 'Internet',
      amountCents: 6000,
      dueDate: t0 + 86400000,
    });
    const goal = fin.createSavingsGoal(userId, { name: 'Emergency Fund', targetCents: 100000 });
    fin.contributeSavings(userId, goal.id, 25000);

    let overview = fin.getOverview(userId);
    expect(overview.netCents).toBe(195500);
    expect(overview.unpaidBillsCount).toBe(1);
    expect(overview.budgets[0].spentCents).toBe(4500);
    expect(overview.savingsGoals[0].currentCents).toBe(25000);

    fin.markBillPaid(userId, bill.id, true);
    overview = fin.getOverview(userId);
    expect(overview.unpaidBillsCount).toBe(0);

    // Register a birthday so proactive briefing surfaces suggestions
    const comm = new CommunicationService(handle.db);
    const bday = new Date(t0 + 2 * 86400000);
    const mm = String(bday.getMonth() + 1).padStart(2, '0');
    const dd = String(bday.getDate()).padStart(2, '0');
    comm.createPerson(userId, { name: 'Alex', birthday: `1992-${mm}-${dd}` });

    const briefing = new ProactiveService(handle.db).getDailyBriefing(userId, t0);
    expect(briefing.upcomingBirthdays).toHaveLength(1);
    expect(briefing.suggestions.length).toBeGreaterThanOrEqual(1);

    // Confirm privacy export includes new tables
    const exported = exportUserData(handle.db, userId);
    expect(exported.people).toHaveLength(1);
    expect(exported.studyPlans).toHaveLength(1);
    expect(exported.flashcards).toHaveLength(1);
    expect(exported.repositories).toHaveLength(1);
    expect(exported.financeTransactions).toHaveLength(2);
    expect(exported.financeBudgets).toHaveLength(1);
    expect(exported.financeBills).toHaveLength(1);
    expect(exported.financeSavingsGoals).toHaveLength(1);

    // Ensure non-existent approval returns NOT_FOUND cleanly for new registered tools
    const res = await executeApprovedTool(
      { db: handle.db, sqlite: handle.sqlite, userId, sessionId },
      'missing-approval',
      {},
    );
    expect(res.ok).toBe(false);
  });
});
