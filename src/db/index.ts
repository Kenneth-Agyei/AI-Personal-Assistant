import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { runMigrations } from './migrate';
import * as schema from './schema';

export type AssistantDatabase = BetterSQLite3Database<typeof schema>;

export interface DatabaseHandle {
  sqlite: Database.Database;
  db: AssistantDatabase;
}

const DEFAULT_DB_PATH = './data/assistant.db';

/**
 * Opens a SQLite database connection with WAL mode and foreign keys enforced.
 */
export function openDatabase(
  dbPath: string = process.env.DATABASE_PATH ?? DEFAULT_DB_PATH,
  options: { migrate?: boolean } = {},
): DatabaseHandle {
  const resolvedPath =
    dbPath === ':memory:' ? ':memory:' : resolve(/*turbopackIgnore: true*/ process.cwd(), dbPath);
  if (resolvedPath !== ':memory:') {
    mkdirSync(dirname(resolvedPath), { recursive: true });
  }

  const sqlite = new Database(resolvedPath);
  if (resolvedPath !== ':memory:') {
    sqlite.pragma('journal_mode = WAL');
  }
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('synchronous = NORMAL');
  sqlite.pragma('busy_timeout = 5000');

  const db = drizzle(sqlite, { schema });
  if (options.migrate) {
    runMigrations(db, sqlite);
  }
  return { sqlite, db };
}

let singleton: DatabaseHandle | null = null;

/**
 * Returns the process-wide migrated SQLite + Drizzle database handle.
 */
export function getDatabase(): DatabaseHandle {
  if (!singleton) {
    singleton = openDatabase(undefined, { migrate: true });
  }
  return singleton;
}

/**
 * Creates a verified SQLite backup using better-sqlite3's online backup API
 * and checks PRAGMA integrity_check on the destination file.
 */
export async function backupAndVerifyDatabase(
  sqlite: Database.Database,
  destinationPath: string,
): Promise<{ path: string; integrityOk: boolean }> {
  const resolvedDest = resolve(/*turbopackIgnore: true*/ process.cwd(), destinationPath);
  mkdirSync(dirname(resolvedDest), { recursive: true });

  await sqlite.backup(resolvedDest);

  const verifyConn = new Database(resolvedDest, { readonly: true });
  try {
    const result = verifyConn.pragma('integrity_check', { simple: true });
    return { path: resolvedDest, integrityOk: result === 'ok' };
  } finally {
    verifyConn.close();
  }
}
