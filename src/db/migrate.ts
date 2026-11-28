import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { resolve } from 'path';
import type { AssistantDatabase } from './index';

const MIGRATIONS_FOLDER = resolve(/*turbopackIgnore: true*/ process.cwd(), 'drizzle');

/**
 * Applies pending Drizzle SQLite migrations to the provided database handle.
 */
export function runMigrations(db: AssistantDatabase, migrationsFolder = MIGRATIONS_FOLDER): void {
  migrate(db, { migrationsFolder });
}
