import type Database from 'better-sqlite3';
import type { z } from 'zod';
import type { AssistantDatabase } from '@/db';
import {
  consumeApproval,
  createApprovalRequest,
  type ApprovalRecord,
} from '@/core/security/approvals';
import { recordAuditEvent } from '@/core/security/audit';

export type ToolPolicyTier = 'read' | 'confirm' | 'blocked';

export interface ToolExecutionContext {
  db: AssistantDatabase;
  sqlite: Database.Database;
  userId: string;
  sessionId: string;
}

export interface ToolContract<TInput extends z.ZodTypeAny, TOutput> {
  name: string;
  description: string;
  version: string;
  riskTier: ToolPolicyTier;
  policyReason: string;
  inputSchema: TInput;
  summarizeArgs: (input: z.infer<TInput>) => string;
  dryRun?: (ctx: ToolExecutionContext, input: z.infer<TInput>) => Promise<unknown> | unknown;
  execute: (ctx: ToolExecutionContext, input: z.infer<TInput>) => Promise<TOutput> | TOutput;
  verify?: (
    ctx: ToolExecutionContext,
    input: z.infer<TInput>,
    output: TOutput,
  ) => Promise<boolean> | boolean;
}

export type GatewayExecutionResult<TOutput = unknown> =
  | {
      ok: true;
      status: 'executed' | 'dry_run';
      verified: boolean;
      data: TOutput;
      auditId: string;
    }
  | {
      ok: false;
      status: 'approval_required';
      approval: ApprovalRecord;
    }
  | {
      ok: false;
      status: 'blocked' | 'denied' | 'validation_error' | 'failed';
      code: string;
      message: string;
    };

/**
 * Centralized Tool Gateway enforcing Zod validation, Permit/Confirm/Block policy,
 * Tier-2 single-use session-bound SHA-256 approvals, post-execution verification, and audit logging.
 */
export async function executeToolThroughGateway<TInput extends z.ZodTypeAny, TOutput>(
  ctx: ToolExecutionContext,
  contract: ToolContract<TInput, TOutput>,
  rawArgs: unknown,
  options: { approvalId?: string; dryRun?: boolean } = {},
): Promise<GatewayExecutionResult<TOutput>> {
  const parsed = contract.inputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    recordAuditEvent(ctx.db, {
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      action: `tool.${contract.name}`,
      resourceType: 'tool',
      status: 'failed',
      metadata: { reason: 'validation_error' },
    });
    return {
      ok: false,
      status: 'validation_error',
      code: 'VALIDATION_ERROR',
      message: parsed.error.issues.map((i) => i.message).join('; '),
    };
  }

  if (contract.riskTier === 'blocked') {
    recordAuditEvent(ctx.db, {
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      action: `tool.${contract.name}`,
      resourceType: 'tool',
      status: 'denied',
      metadata: { reason: 'policy_blocked', policyReason: contract.policyReason },
    });
    return {
      ok: false,
      status: 'blocked',
      code: 'POLICY_BLOCKED',
      message: contract.policyReason,
    };
  }

  if (options.dryRun) {
    const preview = contract.dryRun
      ? await contract.dryRun(ctx, parsed.data)
      : { summary: contract.summarizeArgs(parsed.data), riskTier: contract.riskTier };
    const auditId = recordAuditEvent(ctx.db, {
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      action: `tool.${contract.name}.dry_run`,
      resourceType: 'tool',
      status: 'allowed',
      metadata: { summary: contract.summarizeArgs(parsed.data) },
    });
    return {
      ok: true,
      status: 'dry_run',
      verified: true,
      data: preview as TOutput,
      auditId,
    };
  }

  if (contract.riskTier === 'confirm') {
    if (!options.approvalId) {
      const approval = createApprovalRequest(ctx.db, {
        userId: ctx.userId,
        sessionId: ctx.sessionId,
        toolName: contract.name,
        args: parsed.data,
        argsSummary: contract.summarizeArgs(parsed.data),
        policyReason: contract.policyReason,
      });
      return {
        ok: false,
        status: 'approval_required',
        approval,
      };
    }

    const consumed = consumeApproval(ctx.db, {
      approvalId: options.approvalId,
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      toolName: contract.name,
      args: parsed.data,
    });

    if (!consumed.ok) {
      return {
        ok: false,
        status: 'denied',
        code: consumed.code,
        message: consumed.message,
      };
    }
  }

  try {
    const output = await contract.execute(ctx, parsed.data);
    const verified = contract.verify ? await contract.verify(ctx, parsed.data, output) : true;
    const auditId = recordAuditEvent(ctx.db, {
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      action: `tool.${contract.name}`,
      resourceType: 'tool',
      status: verified ? 'executed' : 'failed',
      metadata: {
        version: contract.version,
        riskTier: contract.riskTier,
        verified,
        summary: contract.summarizeArgs(parsed.data),
      },
    });

    if (!verified) {
      return {
        ok: false,
        status: 'failed',
        code: 'VERIFICATION_FAILED',
        message: `Post-action verification failed for ${contract.name}`,
      };
    }

    return {
      ok: true,
      status: 'executed',
      verified,
      data: output,
      auditId,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tool execution error';
    recordAuditEvent(ctx.db, {
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      action: `tool.${contract.name}`,
      resourceType: 'tool',
      status: 'failed',
      metadata: { error: message },
    });
    return {
      ok: false,
      status: 'failed',
      code: 'EXECUTION_FAILED',
      message,
    };
  }
}
