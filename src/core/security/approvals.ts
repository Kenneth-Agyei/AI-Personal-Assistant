import { randomUUID } from 'crypto';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { approvals } from '@/db/schema';
import { recordAuditEvent } from './audit';
import { hashCanonicalArgs } from './canonical';

export const APPROVAL_TTL_MS = 5 * 60 * 1000;

export interface CreateApprovalInput {
  userId: string;
  sessionId: string;
  toolName: string;
  args: unknown;
  argsSummary: string;
  policyReason: string;
  now?: number;
}

export interface ApprovalRecord {
  id: string;
  userId: string;
  sessionId: string;
  toolName: string;
  argsCanonicalSha256: string;
  argsSummary: string;
  policyReason: string;
  status: 'pending' | 'approved' | 'rejected' | 'consumed' | 'expired';
  expiresAt: number;
  decidedAt: number | null;
  consumedAt: number | null;
  createdAt: number;
}

/**
 * Creates a session-bound, 5-minute TTL Tier-2 approval bound to canonical-argument SHA-256.
 */
export function createApprovalRequest(
  db: AssistantDatabase,
  input: CreateApprovalInput,
): ApprovalRecord {
  const now = input.now ?? Date.now();
  const id = randomUUID();
  const argsCanonicalSha256 = hashCanonicalArgs(input.args);
  const expiresAt = now + APPROVAL_TTL_MS;

  const record: ApprovalRecord = {
    id,
    userId: input.userId,
    sessionId: input.sessionId,
    toolName: input.toolName,
    argsCanonicalSha256,
    argsSummary: input.argsSummary,
    policyReason: input.policyReason,
    status: 'pending',
    expiresAt,
    decidedAt: null,
    consumedAt: null,
    createdAt: now,
  };

  db.insert(approvals).values(record).run();

  recordAuditEvent(db, {
    userId: input.userId,
    sessionId: input.sessionId,
    action: 'approval.create',
    resourceType: 'approval',
    resourceId: id,
    status: 'pending',
    metadata: {
      toolName: input.toolName,
      argsCanonicalSha256,
      policyReason: input.policyReason,
      expiresAt,
    },
  });

  return record;
}

/**
 * Lists approvals scoped to the authenticated user and current session.
 */
export function listSessionApprovals(
  db: AssistantDatabase,
  userId: string,
  sessionId: string,
): ApprovalRecord[] {
  return db
    .select()
    .from(approvals)
    .where(and(eq(approvals.userId, userId), eq(approvals.sessionId, sessionId)))
    .orderBy(desc(approvals.createdAt))
    .all();
}

export type DecideApprovalResult =
  | { ok: true; approval: ApprovalRecord }
  | {
      ok: false;
      code: 'NOT_FOUND' | 'SESSION_MISMATCH' | 'EXPIRED' | 'ALREADY_FINAL';
      message: string;
    };

/**
 * Atomically transitions a pending approval to approved or rejected within the owning session.
 * Final states (approved, rejected, consumed, expired) cannot be reversed.
 */
export function decideApproval(
  db: AssistantDatabase,
  input: {
    approvalId: string;
    userId: string;
    sessionId: string;
    decision: 'approved' | 'rejected';
    now?: number;
  },
): DecideApprovalResult {
  const now = input.now ?? Date.now();
  const existing = db
    .select()
    .from(approvals)
    .where(and(eq(approvals.id, input.approvalId), eq(approvals.userId, input.userId)))
    .get();

  if (!existing) {
    return { ok: false, code: 'NOT_FOUND', message: 'Approval request not found' };
  }

  if (existing.sessionId !== input.sessionId) {
    recordAuditEvent(db, {
      userId: input.userId,
      sessionId: input.sessionId,
      action: 'approval.decide',
      resourceType: 'approval',
      resourceId: existing.id,
      status: 'denied',
      metadata: { reason: 'session_mismatch' },
    });
    return { ok: false, code: 'SESSION_MISMATCH', message: 'Approval belongs to another session' };
  }

  if (existing.status !== 'pending') {
    return {
      ok: false,
      code: 'ALREADY_FINAL',
      message: `Approval is already in state '${existing.status}'`,
    };
  }

  if (existing.expiresAt <= now) {
    db.update(approvals)
      .set({ status: 'expired' })
      .where(and(eq(approvals.id, existing.id), eq(approvals.status, 'pending')))
      .run();
    recordAuditEvent(db, {
      userId: input.userId,
      sessionId: input.sessionId,
      action: 'approval.decide',
      resourceType: 'approval',
      resourceId: existing.id,
      status: 'denied',
      metadata: { reason: 'expired' },
    });
    return { ok: false, code: 'EXPIRED', message: 'Approval request has expired' };
  }

  const updateRes = db
    .update(approvals)
    .set({ status: input.decision, decidedAt: now })
    .where(
      and(
        eq(approvals.id, existing.id),
        eq(approvals.userId, input.userId),
        eq(approvals.sessionId, input.sessionId),
        eq(approvals.status, 'pending'),
        gt(approvals.expiresAt, now),
      ),
    )
    .run();

  if (updateRes.changes !== 1) {
    return { ok: false, code: 'ALREADY_FINAL', message: 'Approval state changed concurrently' };
  }

  const updated = db.select().from(approvals).where(eq(approvals.id, existing.id)).get()!;
  recordAuditEvent(db, {
    userId: input.userId,
    sessionId: input.sessionId,
    action: `approval.${input.decision}`,
    resourceType: 'approval',
    resourceId: updated.id,
    status: input.decision === 'approved' ? 'allowed' : 'denied',
    metadata: { toolName: updated.toolName },
  });

  return { ok: true, approval: updated };
}

export type ConsumeApprovalResult =
  | { ok: true; approval: ApprovalRecord }
  | {
      ok: false;
      code:
        | 'NOT_FOUND'
        | 'SESSION_MISMATCH'
        | 'NOT_APPROVED'
        | 'EXPIRED'
        | 'ARG_MISMATCH'
        | 'ALREADY_CONSUMED';
      message: string;
    };

/**
 * Atomically verifies and consumes a Tier-2 approval exactly once, binding user, session,
 * toolName, canonical-argument SHA-256 hash, and 5-minute expiration.
 */
export function consumeApproval(
  db: AssistantDatabase,
  input: {
    approvalId: string;
    userId: string;
    sessionId: string;
    toolName: string;
    args: unknown;
    now?: number;
  },
): ConsumeApprovalResult {
  const now = input.now ?? Date.now();
  const expectedHash = hashCanonicalArgs(input.args);

  const existing = db
    .select()
    .from(approvals)
    .where(and(eq(approvals.id, input.approvalId), eq(approvals.userId, input.userId)))
    .get();

  if (!existing) {
    return { ok: false, code: 'NOT_FOUND', message: 'Approval request not found' };
  }
  if (existing.sessionId !== input.sessionId) {
    return { ok: false, code: 'SESSION_MISMATCH', message: 'Approval belongs to another session' };
  }
  if (existing.status === 'consumed') {
    return { ok: false, code: 'ALREADY_CONSUMED', message: 'Approval has already been used' };
  }
  if (existing.status !== 'approved') {
    return { ok: false, code: 'NOT_APPROVED', message: `Approval status is '${existing.status}'` };
  }
  if (existing.expiresAt <= now) {
    return { ok: false, code: 'EXPIRED', message: 'Approval has expired' };
  }
  if (existing.toolName !== input.toolName || existing.argsCanonicalSha256 !== expectedHash) {
    recordAuditEvent(db, {
      userId: input.userId,
      sessionId: input.sessionId,
      action: 'approval.consume',
      resourceType: 'approval',
      resourceId: existing.id,
      status: 'denied',
      metadata: { reason: 'arg_or_tool_mismatch', toolName: input.toolName },
    });
    return {
      ok: false,
      code: 'ARG_MISMATCH',
      message: 'Tool name or arguments do not match approval',
    };
  }

  const updateRes = db
    .update(approvals)
    .set({ status: 'consumed', consumedAt: now })
    .where(
      and(
        eq(approvals.id, existing.id),
        eq(approvals.userId, input.userId),
        eq(approvals.sessionId, input.sessionId),
        eq(approvals.toolName, input.toolName),
        eq(approvals.argsCanonicalSha256, expectedHash),
        eq(approvals.status, 'approved'),
        isNull(approvals.consumedAt),
        gt(approvals.expiresAt, now),
      ),
    )
    .run();

  if (updateRes.changes !== 1) {
    return {
      ok: false,
      code: 'ALREADY_CONSUMED',
      message: 'Approval could not be consumed atomically',
    };
  }

  const updated = db.select().from(approvals).where(eq(approvals.id, existing.id)).get()!;
  recordAuditEvent(db, {
    userId: input.userId,
    sessionId: input.sessionId,
    action: 'approval.consume',
    resourceType: 'approval',
    resourceId: updated.id,
    status: 'executed',
    metadata: { toolName: updated.toolName },
  });

  return { ok: true, approval: updated };
}
