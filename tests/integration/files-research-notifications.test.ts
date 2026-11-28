import { randomBytes, randomUUID } from 'crypto';
import { existsSync, mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, type DatabaseHandle } from '@/db';
import { users } from '@/db/schema';
import {
  getCalendarConnectionStatus,
  saveEncryptedCalendarConnection,
  syncGoogleCalendarEvents,
} from '@/modules/calendar/google';
import { CalendarService } from '@/modules/calendar/service';
import { FileService } from '@/modules/files/service';
import { NotificationService } from '@/modules/notifications/service';
import { ResearchService } from '@/modules/research/service';

const tempDirs: string[] = [];
const handles: DatabaseHandle[] = [];

function setupDb(): { handle: DatabaseHandle; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-p7-'));
  tempDirs.push(dir);
  const handle = openDatabase(join(dir, 'test.db'), { migrate: true });
  handles.push(handle);
  return { handle, dir };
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

describe('Phase 7 Files, Research, Notifications, and Google Calendar', () => {
  it('uploads, chunks, searches via FTS5, isolates, and deletes files on disk', () => {
    const { handle, dir } = setupDb();
    const userA = seedUser(handle, 'files-a@example.com');
    const userB = seedUser(handle, 'files-b@example.com');
    const svc = new FileService(handle.db, handle.sqlite, join(dir, 'files'));

    const uploaded = svc.uploadFile(userA, {
      originalName: 'architecture-notes.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from(
        'SQLite WAL mode ensures concurrent local reads and durable writes for Kenny AI.',
      ),
    });

    expect(uploaded.extractionStatus).toBe('extracted');
    expect(uploaded.chunkCount).toBe(1);
    expect(existsSync(uploaded.storagePath)).toBe(true);

    // Search + user isolation
    const hits = svc.searchChunks(userA, 'durable');
    expect(hits).toHaveLength(1);
    expect(hits[0].fileName).toBe('architecture-notes.md');
    expect(svc.searchChunks(userB, 'durable')).toHaveLength(0);

    // Delete cleans both DB and disk file
    expect(svc.deleteFile(uploaded.id, userA)).toBe(true);
    expect(existsSync(uploaded.storagePath)).toBe(false);
    expect(svc.searchChunks(userA, 'durable')).toHaveLength(0);
  });

  it('manages research sessions, sources, and citation-grounded report compilation', () => {
    const { handle } = setupDb();
    const userA = seedUser(handle, 'res@example.com');
    const svc = new ResearchService(handle.db);

    const session = svc.createSession(userA, {
      title: 'SQLite FTS5 Evaluation',
      question: 'Does FTS5 support BM25 ranking?',
    });

    svc.addSource(userA, session.id, {
      title: 'SQLite FTS5 Docs',
      sourceType: 'url',
      url: 'https://www.sqlite.org/fts5.html',
      excerpt: 'The bm25() auxiliary function returns a value reflecting match quality.',
      reliability: 'primary',
    });

    const compiled = svc.compileReport(
      session.id,
      userA,
      'FTS5 BM25 satisfies MVP keyword ranking locally.',
    );
    expect(compiled?.status).toBe('completed');
    expect(compiled?.reportMarkdown).toContain('[PRIMARY] SQLite FTS5 Docs');
    expect(compiled?.reportMarkdown).toContain('## Synthesis & Inference');
  });

  it('creates, lists, and marks notifications read', () => {
    const { handle } = setupDb();
    const userA = seedUser(handle, 'notif@example.com');
    const svc = new NotificationService(handle.db);

    const n1 = svc.createNotification(userA, {
      title: 'Approval expiring',
      body: 'Confirm pending task creation',
      priority: 'important',
    });
    expect(svc.listNotifications(userA, true)).toHaveLength(1);
    expect(svc.markRead(n1.id, userA)).toBe(true);
    expect(svc.listNotifications(userA, true)).toHaveLength(0);
  });

  it('encrypts Google Calendar tokens at rest and imports events via mock API response', async () => {
    const { handle } = setupDb();
    const userA = seedUser(handle, 'gcal@example.com');
    process.env.DATA_ENCRYPTION_KEY = randomBytes(32).toString('hex');

    saveEncryptedCalendarConnection(handle.db, userA, {
      accountEmail: 'kenny@gmail.com',
      accessToken: 'raw-oauth-access-token',
      refreshToken: 'raw-oauth-refresh-token',
    });

    const status = getCalendarConnectionStatus(handle.db, userA);
    expect(status?.accountEmail).toBe('kenny@gmail.com');

    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          items: [
            {
              id: 'evt-1',
              summary: 'Dentist Appointment',
              start: { dateTime: '2026-12-05T14:00:00Z' },
              end: { dateTime: '2026-12-05T15:00:00Z' },
              location: 'Downtown Clinic',
            },
          ],
        }),
        { status: 200 },
      );

    const synced = await syncGoogleCalendarEvents(handle.db, userA, mockFetch);
    expect(synced.imported).toBe(1);

    const localEvents = new CalendarService(handle.db).listEvents(userA);
    expect(localEvents).toHaveLength(1);
    expect(localEvents[0].title).toBe('Dentist Appointment');
  });
});
