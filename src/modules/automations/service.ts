import type Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { automationRuns, automations } from '@/db/schema';
import { recordAuditEvent } from '@/core/security/audit';
import { executeToolThroughGateway } from '@/core/tools/gateway';
import { TOOL_REGISTRY } from '@/core/tools/registry';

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
}
