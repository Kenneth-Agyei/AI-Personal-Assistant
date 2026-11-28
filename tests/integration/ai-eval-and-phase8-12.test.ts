import { randomUUID } from 'crypto';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deflateSync } from 'zlib';
import { openDatabase, type DatabaseHandle } from '@/db';
import { users } from '@/db/schema';
import {
  assertHostedProviderConsent,
  isLocalOllamaEndpoint,
  ProviderConsentError,
  resolveLanguageModel,
} from '@/core/ai/gateway';
import { computeTextVector, cosineSimilarity } from '@/core/memory/embeddings';
import { createSession } from '@/core/security/session';
import { TOOL_REGISTRY, executeApprovedTool } from '@/core/tools/registry';
import { createApprovalRequest } from '@/core/security/approvals';
import { AutomationService } from '@/modules/automations/service';
import { saveEncryptedCalendarConnection } from '@/modules/calendar/google';
import { CommunicationService, ConnectorNotConfiguredError } from '@/modules/communication/service';
import { extractTextFromPdfBuffer } from '@/modules/files/pdf';
import { FileService } from '@/modules/files/service';
import { parseReceiptText } from '@/modules/finance/receipt';
import { MemoryService } from '@/modules/memory/service';
import { importUserSnapshot } from '@/modules/privacy/sync';
import { ProactiveService } from '@/modules/proactive/service';
import { ProductivityService } from '@/modules/productivity/service';

const tempDirs: string[] = [];
const handles: DatabaseHandle[] = [];

function setupDb(): { handle: DatabaseHandle; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-p8-'));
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
      name: 'Phase8 User',
      createdAt: now,
      updatedAt: now,
    })
    .run();
  const { sessionId } = createSession(handle.db, userId);
  return { userId, sessionId };
}

function buildMinimalFlatePdf(text: string): Buffer {
  const streamData = deflateSync(Buffer.from(`BT /F1 12 Tf 72 720 Td (${text}) Tj ET`, 'latin1'));
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R >> endobj\n',
  ];
  const obj4Head = `4 0 obj << /Length ${streamData.length} /Filter /FlateDecode >>\nstream\n`;
  const obj4Tail = '\nendstream\nendobj\n%%EOF\n';
  return Buffer.concat([
    Buffer.from('%PDF-1.4\n', 'latin1'),
    Buffer.from(objects.join(''), 'latin1'),
    Buffer.from(obj4Head, 'latin1'),
    streamData,
    Buffer.from(obj4Tail, 'latin1'),
  ]);
}

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.OLLAMA_BASE_URL;
  delete process.env.DATA_ENCRYPTION_KEY;
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  for (const h of handles.splice(0)) h.sqlite.close();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('Phases 8–12 Personal OS capabilities & AI safety evals', () => {
  it('evaluates scheduled automation ticks and deduplicates proactive notifications', async () => {
    const { handle } = setupDb();
    const { userId, sessionId } = seedUser(handle, 'tick@example.com');
    const prod = new ProductivityService(handle.db);
    const pastDeadline = Date.now() - 2 * 86400000;
    prod.createTask(userId, {
      title: 'Overdue filing',
      priority: 'urgent',
      deadline: pastDeadline,
    });

    const autoSvc = new AutomationService(handle.db, handle.sqlite);
    autoSvc.createAutomation(userId, {
      name: 'Schedule list check',
      triggerType: 'schedule',
      conditionSummary: 'Every 12 hours inspect tasks',
      actionTool: 'tasks_list',
      actionArgs: { status: 'pending' },
    });
    autoSvc.createAutomation(userId, {
      name: 'Overdue warning task',
      triggerType: 'task_overdue',
      conditionSummary: 'Propose review task on overdue items',
      actionTool: 'task_create',
      actionArgs: { title: 'Clear overdue queue', priority: 'high' },
    });

    const tick1 = await autoSvc.evaluateScheduledTick(userId, sessionId);
    expect(tick1.evaluated).toBe(2);
    expect(tick1.triggered).toBe(2);
    expect(tick1.results.find((r) => r.name === 'Overdue warning task')?.status).toBe(
      'approval_required',
    );

    // Second tick within cooldown skips already-run automations
    const tick2 = await autoSvc.evaluateScheduledTick(userId, sessionId);
    expect(tick2.triggered).toBe(0);

    const proactive = new ProactiveService(handle.db);
    const notifRun1 = proactive.dispatchBriefingNotifications(userId);
    expect(notifRun1.notificationsCreated).toBeGreaterThanOrEqual(1);
    const notifRun2 = proactive.dispatchBriefingNotifications(userId);
    expect(notifRun2.notificationsCreated).toBe(0);
  });

  it('supports local Ollama without remote egress consent while enforcing consent on remote endpoints', () => {
    const { handle } = setupDb();
    const { userId, sessionId } = seedUser(handle, 'ollama@example.com');

    expect(isLocalOllamaEndpoint('http://127.0.0.1:11434/v1')).toBe(true);
    expect(isLocalOllamaEndpoint('http://localhost:11434/v1')).toBe(true);
    expect(isLocalOllamaEndpoint('https://remote-llm.example.com/v1')).toBe(false);

    // Loopback Ollama succeeds without hosted consent and resolves a LanguageModel
    expect(() => assertHostedProviderConsent(handle.db, userId, sessionId, 'ollama')).not.toThrow();
    const model = resolveLanguageModel('ollama', 'llama3.2');
    expect(model).toBeTruthy();

    // Non-loopback Ollama MUST require consent
    process.env.OLLAMA_BASE_URL = 'https://remote-ollama.example.com/v1';
    expect(() => assertHostedProviderConsent(handle.db, userId, sessionId, 'ollama')).toThrow(
      ProviderConsentError,
    );
  });

  it('performs hybrid semantic vector search, PDF FlateDecode extraction, and receipt parsing', () => {
    const { handle, dir } = setupDb();
    const { userId } = seedUser(handle, 'vec@example.com');

    // Verify deterministic vector similarity preserves morphological overlap
    const v1 = computeTextVector('architectural guidelines documentation');
    const v2 = computeTextVector('architecture guide document');
    expect(cosineSimilarity(v1, v2)).toBeGreaterThan(0.2);

    const memSvc = new MemoryService(handle.db, handle.sqlite);
    memSvc.createMemory(userId, {
      category: 'preference',
      content: 'Prefers concise architecture briefings in markdown',
      privacyLevel: 'standard',
    });
    memSvc.createMemory(userId, {
      category: 'fact',
      content: 'Confidential architecture banking PIN',
      privacyLevel: 'sensitive',
    });

    const hits = memSvc.searchMemories(userId, 'architectural briefing', {
      includeSensitive: false,
    });
    expect(hits.some((h) => h.content.includes('concise architecture'))).toBe(true);
    expect(hits.some((h) => h.privacyLevel === 'sensitive')).toBe(false);

    const pdfBuf = buildMinimalFlatePdf('Quarterly Roadmap Launch Milestone');
    expect(extractTextFromPdfBuffer(pdfBuf)).toContain('Quarterly Roadmap Launch Milestone');

    const fileSvc = new FileService(handle.db, handle.sqlite, join(dir, 'files'));
    const uploaded = fileSvc.uploadFile(userId, {
      originalName: 'roadmap.pdf',
      mimeType: 'application/pdf',
      buffer: pdfBuf,
    });
    expect(uploaded.extractionStatus).toBe('extracted');
    expect(uploaded.chunkCount).toBeGreaterThan(0);

    const chunkHits = fileSvc.searchChunks(userId, 'Roadmap');
    expect(chunkHits.length).toBeGreaterThanOrEqual(1);

    const parsedReceipt = parseReceiptText(
      'Whole Foods Market\n2026-11-20\nOrganic Apples $5.50\nTOTAL $42.75\n',
    );
    expect(parsedReceipt.merchant).toBe('Whole Foods Market');
    expect(parsedReceipt.amountCents).toBe(4275);
    expect(parsedReceipt.suggestedCategory).toBe('Groceries');
    expect(parsedReceipt.dateText).toBe('2026-11-20');
  });

  it('enforces Tier-2 approval and connector checks for external draft dispatch plus snapshot sync', async () => {
    const { handle } = setupDb();
    const { userId, sessionId } = seedUser(handle, 'comm@example.com');
    const comm = new CommunicationService(handle.db);
    const emailDraft = comm.createDraft(userId, {
      channel: 'email',
      recipient: 'teammate@example.com',
      subject: 'Status',
      body: 'Ready for review',
    });

    // Without Google OAuth token, sendDraft throws ConnectorNotConfiguredError and keeps status='draft'
    await expect(comm.sendDraft(userId, emailDraft.id)).rejects.toThrow(
      ConnectorNotConfiguredError,
    );
    expect(comm.listDrafts(userId)[0].status).toBe('draft');

    // Register encrypted Google OAuth token + approve Tier-2 tool call
    process.env.DATA_ENCRYPTION_KEY =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    saveEncryptedCalendarConnection(handle.db, userId, {
      accountEmail: 'kenny@example.com',
      accessToken: 'ya29.fake-access-token',
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ id: 'msg-1' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(TOOL_REGISTRY.has('message_send_draft')).toBe(true);
    const approval = createApprovalRequest(handle.db, {
      userId,
      sessionId,
      toolName: 'message_send_draft',
      args: { draftId: emailDraft.id },
      argsSummary: `Send message draft ${emailDraft.id}`,
      policyReason: 'Confirm external email dispatch',
    });
    handle.db
      .update((await import('@/db/schema')).approvals)
      .set({ status: 'approved', decidedAt: Date.now() })
      .run();

    const gwRes = await executeApprovedTool(
      { db: handle.db, sqlite: handle.sqlite, userId, sessionId },
      approval.id,
      { draftId: emailDraft.id },
    );
    expect(gwRes.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(comm.listDrafts(userId)[0].status).toBe('sent');

    // Snapshot import deduplicates cleanly
    const s1 = importUserSnapshot(handle.db, handle.sqlite, userId, sessionId, {
      memories: [{ category: 'fact', content: 'Sync smoke item' }],
      tasks: [{ title: 'Sync smoke task', priority: 'medium' }],
      people: [{ name: 'Jordan', relationship: 'colleague' }],
      flashcards: [{ front: 'Sync question', back: 'Sync answer' }],
    });
    expect(s1).toEqual({
      importedMemories: 1,
      importedTasks: 1,
      importedPeople: 1,
      importedFlashcards: 1,
    });
    const s2 = importUserSnapshot(handle.db, handle.sqlite, userId, sessionId, {
      memories: [{ category: 'fact', content: 'Sync smoke item' }],
      tasks: [{ title: 'Sync smoke task', priority: 'medium' }],
    });
    expect(s2).toEqual({
      importedMemories: 0,
      importedTasks: 0,
      importedPeople: 0,
      importedFlashcards: 0,
    });
  });
});
