import { randomUUID } from 'crypto';
import { and, desc, eq } from 'drizzle-orm';
import { existsSync, readdirSync, statSync } from 'fs';
import { resolve } from 'path';
import type { AssistantDatabase } from '@/db';
import { repositories } from '@/db/schema';

export class DeveloperService {
  constructor(private readonly db: AssistantDatabase) {}

  registerRepository(
    userId: string,
    input: { name: string; localPath: string; defaultBranch?: string; notes?: string | null },
  ) {
    const resolved = resolve(/*turbopackIgnore: true*/ input.localPath);
    if (!existsSync(resolved)) {
      throw new Error('Local repository path does not exist');
    }
    const record = {
      id: randomUUID(),
      userId,
      name: input.name.trim(),
      localPath: resolved,
      defaultBranch: input.defaultBranch?.trim() || 'main',
      notes: input.notes ?? null,
      createdAt: Date.now(),
    };
    this.db.insert(repositories).values(record).run();
    return record;
  }

  listRepositories(userId: string) {
    return this.db
      .select()
      .from(repositories)
      .where(eq(repositories.userId, userId))
      .orderBy(desc(repositories.createdAt))
      .all();
  }

  /**
   * Bounded, read-only top-level directory listing for a registered repository.
   */
  inspectRepositoryEntries(userId: string, repoId: string) {
    const repo = this.db
      .select()
      .from(repositories)
      .where(and(eq(repositories.id, repoId), eq(repositories.userId, userId)))
      .get();
    if (!repo || !existsSync(repo.localPath)) return null;

    const entries = readdirSync(repo.localPath)
      .filter((name) => name !== 'node_modules' && name !== '.git' && name !== '.next')
      .slice(0, 60)
      .map((name) => {
        const full = resolve(/*turbopackIgnore: true*/ repo.localPath, name);
        const isDir = statSync(full).isDirectory();
        return { name, type: isDir ? ('directory' as const) : ('file' as const) };
      });

    return { repo, entries };
  }

  deleteRepository(id: string, userId: string): boolean {
    const res = this.db
      .delete(repositories)
      .where(and(eq(repositories.id, id), eq(repositories.userId, userId)))
      .run();
    return res.changes > 0;
  }
}
