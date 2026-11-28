import { randomUUID } from 'crypto';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, type DatabaseHandle } from '@/db';
import { users } from '@/db/schema';
import {
  APPROVAL_TTL_MS,
  consumeApproval,
  createApprovalRequest,
  decideApproval,
} from '@/core/security/approvals';
import { listUserAuditEvents } from '@/core/security/audit';
import {
  grantProviderConsent,
  hasActiveProviderConsent,
  revokeProviderConsent,
} from '@/core/security/consent';
import { hashPassword } from '@/core/security/password';
import {
  authenticateSessionToken,
  createSession,
  revokeOtherSessions,
  revokeSession,
} from '@/core/security/session';

const tempDirs: string[] = [];
const handles: DatabaseHandle[] = [];

function setupMigratedDb(): DatabaseHandle {
  const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-p1-'));
  tempDirs.push(dir);
  const handle = openDatabase(join(dir, 'test.db'), { migrate: true });
  handles.push(handle);
  return handle;
}

async function seedUser(handle: DatabaseHandle, email = 'kenny@example.com'): Promise<string> {
  const id = randomUUID();
  const now = Date.now();
  handle.db
    .insert(users)
    .values({
      id,
      email,
      passwordHash: await hashPassword('super-secret-password'),
      name: 'Kenny',
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return id;
}

afterEach(() => {
  for (const h of handles.splice(0)) {
    h.sqlite.close();
  }
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('Phase 1 sessions, approvals, consent, and audit', () => {
  it('creates, validates, and revokes server-side sessions', async () => {
    const handle = setupMigratedDb();
    const userId = await seedUser(handle);

    const s1 = createSession(handle.db, userId);
    const s2 = createSession(handle.db, userId);

    const auth1 = authenticateSessionToken(handle.db, s1.rawToken);
    expect(auth1?.user.id).toBe(userId);
    expect(auth1?.session.id).toBe(s1.sessionId);

    // Expired session fails validation
    expect(authenticateSessionToken(handle.db, s1.rawToken, s1.expiresAt + 1)).toBeNull();

    // Revoking other sessions preserves s1 and invalidates s2
    expect(revokeOtherSessions(handle.db, userId, s1.sessionId)).toBe(1);
    expect(authenticateSessionToken(handle.db, s2.rawToken)).toBeNull();
    expect(authenticateSessionToken(handle.db, s1.rawToken)?.session.id).toBe(s1.sessionId);

    // Revoking s1 invalidates it
    expect(revokeSession(handle.db, s1.sessionId, userId)).toBe(true);
    expect(authenticateSessionToken(handle.db, s1.rawToken)).toBeNull();
  });

  it('enforces session binding, canonical arg SHA-256, 5-min TTL, and single-use approvals', async () => {
    const handle = setupMigratedDb();
    const userId = await seedUser(handle, 'owner@example.com');
    const otherUserId = await seedUser(handle, 'other@example.com');
    const { sessionId: sessionA } = createSession(handle.db, userId);
    const { sessionId: sessionB } = createSession(handle.db, userId);

    const baseTime = 1_700_000_000_000;
    const reqArgs = { to: 'alex@example.com', subject: 'Hello', count: 1 };

    const approval = createApprovalRequest(handle.db, {
      userId,
      sessionId: sessionA,
      toolName: 'send_email',
      args: reqArgs,
      argsSummary: 'Send email to alex@example.com',
      policyReason: 'External communication requires confirmation',
      now: baseTime,
    });

    // Different user or different session cannot decide
    expect(
      decideApproval(handle.db, {
        approvalId: approval.id,
        userId: otherUserId,
        sessionId: sessionA,
        decision: 'approved',
        now: baseTime + 1000,
      }),
    ).toMatchObject({ ok: false, code: 'NOT_FOUND' });

    expect(
      decideApproval(handle.db, {
        approvalId: approval.id,
        userId,
        sessionId: sessionB,
        decision: 'approved',
        now: baseTime + 1000,
      }),
    ).toMatchObject({ ok: false, code: 'SESSION_MISMATCH' });

    // Approve in owning session
    const decided = decideApproval(handle.db, {
      approvalId: approval.id,
      userId,
      sessionId: sessionA,
      decision: 'approved',
      now: baseTime + 2000,
    });
    expect(decided.ok).toBe(true);

    // Conflict rule: cannot reverse decided approval
    expect(
      decideApproval(handle.db, {
        approvalId: approval.id,
        userId,
        sessionId: sessionA,
        decision: 'rejected',
        now: baseTime + 3000,
      }),
    ).toMatchObject({ ok: false, code: 'ALREADY_FINAL' });

    // Tampered arguments fail consumption
    expect(
      consumeApproval(handle.db, {
        approvalId: approval.id,
        userId,
        sessionId: sessionA,
        toolName: 'send_email',
        args: { to: 'evil@example.com', subject: 'Hello', count: 1 },
        now: baseTime + 4000,
      }),
    ).toMatchObject({ ok: false, code: 'ARG_MISMATCH' });

    // Wrong session fails consumption
    expect(
      consumeApproval(handle.db, {
        approvalId: approval.id,
        userId,
        sessionId: sessionB,
        toolName: 'send_email',
        args: reqArgs,
        now: baseTime + 4000,
      }),
    ).toMatchObject({ ok: false, code: 'SESSION_MISMATCH' });

    // Reordered keys with identical values succeed and consume atomically once
    const reorderedArgs = { count: 1, subject: 'Hello', to: 'alex@example.com' };
    const firstConsume = consumeApproval(handle.db, {
      approvalId: approval.id,
      userId,
      sessionId: sessionA,
      toolName: 'send_email',
      args: reorderedArgs,
      now: baseTime + 5000,
    });
    expect(firstConsume.ok).toBe(true);

    // Second consume fails single-use guard
    const secondConsume = consumeApproval(handle.db, {
      approvalId: approval.id,
      userId,
      sessionId: sessionA,
      toolName: 'send_email',
      args: reorderedArgs,
      now: baseTime + 6000,
    });
    expect(secondConsume).toMatchObject({ ok: false, code: 'ALREADY_CONSUMED' });

    // 5-minute TTL expiration check
    const expiring = createApprovalRequest(handle.db, {
      userId,
      sessionId: sessionA,
      toolName: 'delete_task',
      args: { id: 't1' },
      argsSummary: 'Delete task t1',
      policyReason: 'Destructive action',
      now: baseTime,
    });
    expect(
      decideApproval(handle.db, {
        approvalId: expiring.id,
        userId,
        sessionId: sessionA,
        decision: 'approved',
        now: baseTime + APPROVAL_TTL_MS,
      }),
    ).toMatchObject({ ok: false, code: 'EXPIRED' });

    // Audit trail recorded lifecycle events
    const events = listUserAuditEvents(handle.db, userId);
    expect(events.length).toBeGreaterThanOrEqual(4);
  });

  it('tracks hosted provider prompt-egress consent grant and revocation', async () => {
    const handle = setupMigratedDb();
    const userId = await seedUser(handle);

    expect(hasActiveProviderConsent(handle.db, userId, 'openai')).toBe(false);
    grantProviderConsent(handle.db, userId, 'openai');
    expect(hasActiveProviderConsent(handle.db, userId, 'openai')).toBe(true);

    expect(revokeProviderConsent(handle.db, userId, 'openai')).toBe(1);
    expect(hasActiveProviderConsent(handle.db, userId, 'openai')).toBe(false);
  });
});
