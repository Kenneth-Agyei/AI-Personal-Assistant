import { randomUUID } from 'crypto';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { MockLanguageModelV4 } from 'ai/test';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, type DatabaseHandle } from '@/db';
import { users } from '@/db/schema';
import { generateAssistantResponse, ProviderConsentError } from '@/core/ai/gateway';
import { decideApproval } from '@/core/security/approvals';
import { listUserAuditEvents } from '@/core/security/audit';
import { grantProviderConsent } from '@/core/security/consent';
import { createSession } from '@/core/security/session';
import { executeToolThroughGateway } from '@/core/tools/gateway';
import { executeApprovedTool, TOOL_REGISTRY } from '@/core/tools/registry';
import { ProductivityService } from '@/modules/productivity/service';

const tempDirs: string[] = [];
const handles: DatabaseHandle[] = [];

function setupDb(): DatabaseHandle {
  const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-gw-'));
  tempDirs.push(dir);
  const handle = openDatabase(join(dir, 'test.db'), { migrate: true });
  handles.push(handle);
  return handle;
}

function seedUser(handle: DatabaseHandle): { userId: string; sessionId: string } {
  const userId = randomUUID();
  const now = Date.now();
  handle.db
    .insert(users)
    .values({
      id: userId,
      email: 'ai@example.com',
      passwordHash: 'scrypt$test$test',
      name: 'AI Tester',
      createdAt: now,
      updatedAt: now,
    })
    .run();
  const { sessionId } = createSession(handle.db, userId);
  return { userId, sessionId };
}

function makeMockModel(text: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text', text }],
      finishReason: { unified: 'stop', raw: undefined },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 12, text: 12, reasoning: undefined },
      },
      warnings: [],
    }),
  });
}

afterEach(() => {
  for (const h of handles.splice(0)) h.sqlite.close();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('AI Gateway consent & Tool Gateway security firewall', () => {
  it('blocks hosted provider calls until explicit prompt-egress consent is granted', async () => {
    const handle = setupDb();
    const { userId, sessionId } = await seedUser(handle);

    await expect(
      generateAssistantResponse({
        db: handle.db,
        userId,
        sessionId,
        provider: 'openai',
        modelId: 'gpt-4o-mini',
        instructions: 'Help user',
        messages: [{ role: 'user', content: 'Hi' }],
        modelOverride: makeMockModel('Hello!'),
      }),
    ).rejects.toBeInstanceOf(ProviderConsentError);

    grantProviderConsent(handle.db, userId, 'openai');

    const res = await generateAssistantResponse({
      db: handle.db,
      userId,
      sessionId,
      provider: 'openai',
      modelId: 'gpt-4o-mini',
      instructions: 'Help user',
      messages: [{ role: 'user', content: 'Hi' }],
      modelOverride: makeMockModel('Hello after consent!'),
    });
    expect(res.text).toBe('Hello after consent!');
  });

  it('permits Tier-1 reads, gates Tier-2 writes behind single-use approvals, and blocks forbidden tools', async () => {
    const handle = setupDb();
    const { userId, sessionId } = await seedUser(handle);
    const ctx = { db: handle.db, sqlite: handle.sqlite, userId, sessionId };

    // Tier-1 read auto-executes
    const listRes = await executeToolThroughGateway(ctx, TOOL_REGISTRY.get('tasks_list')!, {});
    expect(listRes.ok).toBe(true);

    // Blocked tool is denied and audited
    const blockedRes = await executeToolThroughGateway(
      ctx,
      TOOL_REGISTRY.get('external_web_fetch')!,
      { url: 'https://example.com' },
    );
    expect(blockedRes).toMatchObject({ ok: false, status: 'blocked', code: 'POLICY_BLOCKED' });

    // Tier-2 write without approval creates pending approval without mutating tasks
    const taskArgs = { title: 'Confirmable task', priority: 'high' as const };
    const gateRes = await executeToolThroughGateway(
      ctx,
      TOOL_REGISTRY.get('task_create')!,
      taskArgs,
    );
    expect(gateRes.ok).toBe(false);
    if (gateRes.ok || gateRes.status !== 'approval_required') {
      throw new Error('Expected approval_required');
    }
    expect(new ProductivityService(handle.db).listTasks(userId)).toHaveLength(0);

    // Approve in session
    const decision = decideApproval(handle.db, {
      approvalId: gateRes.approval.id,
      userId,
      sessionId,
      decision: 'approved',
    });
    expect(decision.ok).toBe(true);

    // Tampered args rejected
    const tampered = await executeApprovedTool(ctx, gateRes.approval.id, {
      title: 'Different task',
      priority: 'high',
    });
    expect(tampered).toMatchObject({ ok: false, status: 'denied', code: 'ARG_MISMATCH' });

    // Matching args execute, verify, and mutate DB
    const executed = await executeApprovedTool(ctx, gateRes.approval.id, taskArgs);
    expect(executed).toMatchObject({ ok: true, status: 'executed', verified: true });
    expect(new ProductivityService(handle.db).listTasks(userId)).toHaveLength(1);

    // Single-use replay rejected
    const replay = await executeApprovedTool(ctx, gateRes.approval.id, taskArgs);
    expect(replay).toMatchObject({ ok: false, status: 'denied', code: 'ALREADY_CONSUMED' });

    // Audit log captured all events
    const audit = listUserAuditEvents(handle.db, userId);
    expect(audit.some((e) => e.action === 'tool.task_create' && e.status === 'executed')).toBe(
      true,
    );
    expect(audit.some((e) => e.action === 'tool.external_web_fetch' && e.status === 'denied')).toBe(
      true,
    );
  });
});
