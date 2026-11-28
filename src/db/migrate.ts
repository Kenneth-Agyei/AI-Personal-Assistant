import type Database from 'better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { resolve } from 'path';
import type { AssistantDatabase } from './index';

const MIGRATIONS_FOLDER = resolve(/*turbopackIgnore: true*/ process.cwd(), 'drizzle');

/**
 * Ensures SQLite FTS5 virtual table and sync triggers exist for memory search.
 */
export function ensureMemoryFts(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
      memory_id UNINDEXED,
      user_id UNINDEXED,
      category UNINDEXED,
      content
    );
    CREATE TRIGGER IF NOT EXISTS memories_ai AFTER INSERT ON memories BEGIN
      INSERT INTO memories_fts(memory_id, user_id, category, content)
      VALUES (new.id, new.user_id, new.category, new.content);
    END;
    CREATE TRIGGER IF NOT EXISTS memories_ad AFTER DELETE ON memories BEGIN
      DELETE FROM memories_fts WHERE memory_id = old.id;
    END;
    CREATE TRIGGER IF NOT EXISTS memories_au AFTER UPDATE ON memories BEGIN
      DELETE FROM memories_fts WHERE memory_id = old.id;
      INSERT INTO memories_fts(memory_id, user_id, category, content)
      VALUES (new.id, new.user_id, new.category, new.content);
    END;

    CREATE VIRTUAL TABLE IF NOT EXISTS document_chunks_fts USING fts5(
      chunk_id UNINDEXED,
      file_id UNINDEXED,
      user_id UNINDEXED,
      content
    );
    CREATE TRIGGER IF NOT EXISTS document_chunks_ai AFTER INSERT ON document_chunks BEGIN
      INSERT INTO document_chunks_fts(chunk_id, file_id, user_id, content)
      VALUES (new.id, new.file_id, new.user_id, new.content);
    END;
    CREATE TRIGGER IF NOT EXISTS document_chunks_ad AFTER DELETE ON document_chunks BEGIN
      DELETE FROM document_chunks_fts WHERE chunk_id = old.id;
    END;
    CREATE TRIGGER IF NOT EXISTS document_chunks_au AFTER UPDATE ON document_chunks BEGIN
      DELETE FROM document_chunks_fts WHERE chunk_id = old.id;
      INSERT INTO document_chunks_fts(chunk_id, file_id, user_id, content)
      VALUES (new.id, new.file_id, new.user_id, new.content);
    END;
  `);
}

/**
 * Applies pending Drizzle SQLite migrations and ensures FTS5 tables/triggers.
 */
export function runMigrations(
  db: AssistantDatabase,
  sqlite: Database.Database,
  migrationsFolder = MIGRATIONS_FOLDER,
): void {
  migrate(db, { migrationsFolder });
  ensureMemoryFts(sqlite);
}
