import { backupAndVerifyDatabase, openDatabase } from '../src/db';

async function main(): Promise<void> {
  const dbPath = process.env.DATABASE_PATH ?? './data/assistant.db';
  const backupDir = process.env.BACKUP_DIR ?? './data/backups';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const destination = `${backupDir}/assistant-${stamp}.db`;

  const { sqlite } = openDatabase(dbPath);
  try {
    const { path, integrityOk } = await backupAndVerifyDatabase(sqlite, destination);
    if (!integrityOk) {
      console.error(`Backup integrity check failed for ${path}`);
      process.exit(1);
    }
    console.log(`Verified SQLite backup created at ${path}`);
  } finally {
    sqlite.close();
  }
}

main().catch((err) => {
  console.error('Backup failed:', err);
  process.exit(1);
});
