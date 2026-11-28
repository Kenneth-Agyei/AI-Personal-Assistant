import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { backupAndVerifyDatabase, openDatabase } from '@/db';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('SQLite local-first database', () => {
  it('enables WAL mode and foreign keys on file-backed SQLite', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-db-'));
    tempDirs.push(dir);
    const dbPath = join(dir, 'test.db');

    const { sqlite } = openDatabase(dbPath);
    try {
      const journalMode = sqlite.pragma('journal_mode', { simple: true });
      const foreignKeys = sqlite.pragma('foreign_keys', { simple: true });
      expect(String(journalMode).toLowerCase()).toBe('wal');
      expect(foreignKeys).toBe(1);
    } finally {
      sqlite.close();
    }
  });

  it('creates and verifies an online SQLite backup', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'kenny-ai-backup-'));
    tempDirs.push(dir);
    const dbPath = join(dir, 'source.db');
    const backupPath = join(dir, 'backups', 'snapshot.db');

    const { sqlite } = openDatabase(dbPath);
    try {
      sqlite.exec('CREATE TABLE ping (id INTEGER PRIMARY KEY, label TEXT NOT NULL);');
      sqlite.exec("INSERT INTO ping (label) VALUES ('ok');");

      const result = await backupAndVerifyDatabase(sqlite, backupPath);
      expect(result.integrityOk).toBe(true);
    } finally {
      sqlite.close();
    }
  });
});
