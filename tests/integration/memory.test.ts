import { randomUUID } from 'crypto';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, type DatabaseHandle } from '@/db';
import { users } from '@/db/schema';
import { MemoryService } from '@/modules/memory/service';

const tempDirs: string[] = [];
const handles: DatabaseHandle[] = [];

function setupDb(): DatabaseHandle {
  const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-mem-'));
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

describe('MemoryService (SQLite + FTS5)', () => {
  it('supports CRUD, FTS5 search, correction, and user isolation', async () => {
    const handle = setupDb();
    const userA = await seedUser(handle, 'a@example.com');
    const userB = await seedUser(handle, 'b@example.com');
    const svc = new MemoryService(handle.db, handle.sqlite);

    const created = svc.createMemory(userA, {
      category: 'preference',
      content: 'Prefers concise TypeScript code examples',
      confidence: 0.9,
    });
    expect(created.content).toContain('TypeScript');

    // User isolation
    expect(svc.getMemoryById(created.id, userB)).toBeNull();
    expect(svc.deleteMemory(created.id, userB)).toBe(false);

    // FTS5 search
    const hits = svc.searchMemories(userA, 'TypeScript');
    expect(hits.length).toBe(1);
    expect(hits[0].id).toBe(created.id);
    expect(svc.searchMemories(userB, 'TypeScript')).toHaveLength(0);

    // User correction
    const corrected = svc.correctMemory(created.id, userA, 'Prefers strict TypeScript with Zod');
    expect(corrected?.confidence).toBe(1.0);
    expect(svc.searchMemories(userA, 'Zod')).toHaveLength(1);

    // Deletion removes from FTS5 as well
    expect(svc.deleteMemory(created.id, userA)).toBe(true);
    expect(svc.searchMemories(userA, 'Zod')).toHaveLength(0);
  });

  it('enforces bounded context retrieval and excludes sensitive memories', async () => {
    const handle = setupDb();
    const userA = await seedUser(handle, 'ctx@example.com');
    const svc = new MemoryService(handle.db, handle.sqlite);

    svc.createMemory(userA, {
      category: 'fact',
      content: 'Passport number 999999 for travel planning',
      privacyLevel: 'sensitive',
      relevance: 1.0,
    });

    for (let i = 0; i < 8; i++) {
      svc.createMemory(userA, {
        category: 'project',
        content: `Project planning note number ${i}`,
        privacyLevel: 'standard',
      });
    }

    const context = svc.retrieveRelevantForContext(userA, 'planning', 5);
    expect(context.length).toBeLessThanOrEqual(5);
    expect(context.some((m) => m.privacyLevel === 'sensitive')).toBe(false);
  });

  it('detects duplicates and potential conflicts', async () => {
    const handle = setupDb();
    const userA = await seedUser(handle, 'dup@example.com');
    const svc = new MemoryService(handle.db, handle.sqlite);

    svc.createMemory(userA, {
      category: 'preference',
      content: 'Primary editor theme is dark mode',
    });

    expect(svc.detectDuplicate(userA, '  primary editor theme is dark mode  ')).not.toBeNull();

    const conflict = svc.detectPotentialConflict(
      userA,
      'Primary editor theme is light mode',
      'preference',
    );
    expect(conflict).not.toBeNull();
  });
});
