import type Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { automationRuns, automations } from '@/db/schema';
import { recordAuditEvent } from '@/core/security/audit';
import { executeToolThroughGateway } from '@/core/tools/gateway';
import { TOOL_REGISTRY } from '@/core/tools/registry';
import { CalendarService } from '@/modules/calendar/service';
import { CommunicationService } from '@/modules/communication/service';
import { ProductivityService } from '@/modules/productivity/service';

export type AutomationTriggerType =
  'manual' | 'schedule' | 'task_overdue' | 'birthday' | 'calendar_conflict';

export class AutomationService {
  constructor(
    private readonly db: AssistantDatabase,
    private readonly sqlite: Database.Database,
  ) {}

  createAutomation(
    userId: string,
    input: {
      name: string;
      triggerType: AutomationTriggerType;
      conditionSummary: string;
      actionTool: string;
      actionArgs?: Record<string, unknown>;
      requiresApproval?: boolean;
    },
  ) {
    if (!TOOL_REGISTRY.has(input.actionTool)) {
      throw new Error(`Unknown action tool: ${input.actionTool}`);
    }
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      name: input.name.trim(),
      triggerType: input.triggerType,
      conditionSummary: input.conditionSummary.trim(),
      actionTool: input.actionTool,
      actionArgsJson: JSON.stringify(input.actionArgs ?? {}),
      requiresApproval: input.requiresApproval ?? true,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(automations).values(record).run();
    return record;
  }

  listAutomations(userId: string) {
    const rules = this.db
      .select()
      .from(automations)
      .where(eq(automations.userId, userId))
      .orderBy(desc(automations.createdAt))
      .all();

    return rules.map((r) => ({
      ...r,
      recentRuns: this.db
        .select()
        .from(automationRuns)
        .where(eq(automationRuns.automationId, r.id))
        .orderBy(desc(automationRuns.createdAt))
        .limit(5)
        .all(),
    }));
  }

  toggleAutomation(id: string, userId: string, enabled: boolean) {
    const res = this.db
      .update(automations)
      .set({ enabled, updatedAt: Date.now() })
      .where(and(eq(automations.id, id), eq(automations.userId, userId)))
      .run();
    return res.changes > 0;
  }

  deleteAutomation(id: string, userId: string): boolean {
    const res = this.db
      .delete(automations)
      .where(and(eq(automations.id, id), eq(automations.userId, userId)))
      .run();
    return res.changes > 0;
  }

  /**
   * Executes an automation through the Tool Gateway:
   * Trigger -> Conditions -> Tool Gateway (Dry-Run or Approval/Execution) -> Audit.
   */
  async runAutomation(
    userId: string,
    sessionId: string,
    automationId: string,
    mode: 'dry_run' | 'live',
  ) {
    const rule = this.db
      .select()
      .from(automations)
      .where(and(eq(automations.id, automationId), eq(automations.userId, userId)))
      .get();
    if (!rule) return null;

    const contract = TOOL_REGISTRY.get(rule.actionTool);
    if (!contract) {
      throw new Error(`Tool '${rule.actionTool}' is no longer registered`);
    }

    const args = JSON.parse(rule.actionArgsJson) as Record<string, unknown>;
    const gwResult = await executeToolThroughGateway(
      { db: this.db, sqlite: this.sqlite, userId, sessionId },
      contract,
      args,
      { dryRun: mode === 'dry_run' },
    );

    const runId = randomUUID();
    let status: 'simulated' | 'approval_required' | 'executed' | 'failed' = 'failed';
    let summary = 'Automation failed';
    let approvalId: string | null = null;

    if (gwResult.ok) {
      status = mode === 'dry_run' ? 'simulated' : 'executed';
      summary =
        mode === 'dry_run'
          ? `Dry-run simulated ${rule.actionTool}: ${contract.summarizeArgs(args)}`
          : `Executed ${rule.actionTool} (verified=${gwResult.verified})`;
    } else if (gwResult.status === 'approval_required') {
      status = 'approval_required';
      approvalId = gwResult.approval.id;
      summary = `Confirmation required: ${gwResult.approval.argsSummary}`;
    } else {
      summary = gwResult.message;
    }

    const runRecord = {
      id: runId,
      automationId: rule.id,
      userId,
      mode,
      status,
      summary,
      approvalId,
      createdAt: Date.now(),
    };
    this.db.insert(automationRuns).values(runRecord).run();

    recordAuditEvent(this.db, {
      userId,
      sessionId,
      action: `automation.${mode}`,
      resourceType: 'automation',
      resourceId: rule.id,
      status:
        status === 'failed' ? 'failed' : status === 'approval_required' ? 'pending' : 'executed',
      metadata: { runId, tool: rule.actionTool, approvalId },
    });

    return { run: runRecord, gateway: gwResult };
  }

  /**
   * Evaluates all enabled non-manual automation rules for a user and executes matching triggers
   * through the centralized Tool Gateway without bypassing confirmation rules.
   */
  async evaluateScheduledTick(userId: string, sessionId: string, now = Date.now()) {
    const rules = this.listAutomations(userId).filter(
      (r) => r.enabled && r.triggerType !== 'manual',
    );
    const prod = new ProductivityService(this.db);
    const comm = new CommunicationService(this.db);
    const cal = new CalendarService(this.db);

    const overdueCount = prod
      .listTasks(userId, 'pending', 50)
      .filter((t) => t.deadline !== null && t.deadline < now).length;
    const birthdayCount = comm.getUpcomingBirthdays(userId, 7, new Date(now)).length;
    const events = cal.listEvents(userId, {
      start: now,
      end: now + 7 * 86400000,
      limit: 50,
    });
    let hasConflict = false;
    for (let i = 0; i < events.length - 1; i++) {
      if (events[i].endTime > events[i + 1].startTime) {
        hasConflict = true;
        break;
      }
    }

    const results: Array<{ automationId: string; name: string; status: string; summary: string }> =
      [];
    for (const rule of rules) {
      const lastRunAt = rule.recentRuns[0]?.createdAt ?? 0;
      const cooldownMs = rule.triggerType === 'schedule' ? 12 * 3600 * 1000 : 6 * 3600 * 1000;
      if (lastRunAt > 0 && now - lastRunAt < cooldownMs) continue;

      let shouldFire = false;
      if (rule.triggerType === 'schedule') shouldFire = true;
      if (rule.triggerType === 'task_overdue' && overdueCount > 0) shouldFire = true;
      if (rule.triggerType === 'birthday' && birthdayCount > 0) shouldFire = true;
      if (rule.triggerType === 'calendar_conflict' && hasConflict) shouldFire = true;
      if (!shouldFire) continue;

      const exec = await this.runAutomation(userId, sessionId, rule.id, 'live');
      if (exec) {
        results.push({
          automationId: rule.id,
          name: rule.name,
          status: exec.run.status,
          summary: exec.run.summary,
        });
      }
    }

    return { evaluated: rules.length, triggered: results.length, results };
  }
}
