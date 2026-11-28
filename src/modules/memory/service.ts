import type Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { memories } from '@/db/schema';
import { SemanticVectorStore } from '@/core/memory/embeddings';

export type MemoryCategory =
  | 'fact'
  | 'preference'
  | 'person'
  | 'project'
  | 'goal'
  | 'event'
  | 'habit'
  | 'decision'
  | 'context';

export type MemoryLifecycleState = 'active' | 'archived' | 'conflicted';
export type MemoryPrivacyLevel = 'private' | 'standard' | 'sensitive';

export interface CreateMemoryInput {
  category?: MemoryCategory;
  content: string;
  source?: string;
  confidence?: number;
  relevance?: number;
  lifecycleState?: MemoryLifecycleState;
  privacyLevel?: MemoryPrivacyLevel;
  metadata?: Record<string, unknown>;
}

export interface MemoryFilter {
  userId: string;
  categories?: MemoryCategory[];
  lifecycleStates?: MemoryLifecycleState[];
  privacyLevels?: MemoryPrivacyLevel[];
  limit?: number;
  offset?: number;
}

const MAX_CONTEXT_MEMORIES = 5;

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3),
  );
}

/**
 * Escapes raw user search text into a safe FTS5 prefix/token query.
 */
function buildSafeFtsQuery(raw: string): string | null {
  const tokens = raw
    .trim()
    .replace(/['"*():^-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .slice(0, 12);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' OR ');
}

export class MemoryService {
  constructor(
    private readonly db: AssistantDatabase,
    private readonly sqlite: Database.Database,
  ) {}

  createMemory(userId: string, input: CreateMemoryInput) {
    const now = Date.now();
    const id = randomUUID();
    const record = {
      id,
      userId,
      category: input.category ?? ('fact' as const),
      content: input.content.trim(),
      source: input.source ?? 'user_input',
      confidence: Math.min(Math.max(input.confidence ?? 1.0, 0), 1),
      relevance: Math.min(Math.max(input.relevance ?? 0.5, 0), 1),
      lifecycleState: input.lifecycleState ?? ('active' as const),
      privacyLevel: input.privacyLevel ?? ('standard' as const),
      metadataJson: JSON.stringify(input.metadata ?? {}),
      createdAt: now,
      updatedAt: now,
    };

    this.db.insert(memories).values(record).run();
    if (record.lifecycleState === 'active') {
      new SemanticVectorStore(this.db).upsert(userId, 'memory', record.id, record.content);
    }
    return record;
  }

  getMemoryById(id: string, userId: string) {
    return (
      this.db
        .select()
        .from(memories)
        .where(and(eq(memories.id, id), eq(memories.userId, userId)))
        .get() ?? null
    );
  }

  listMemories(filter: MemoryFilter) {
    const conditions = [eq(memories.userId, filter.userId)];
    if (filter.categories && filter.categories.length > 0) {
      conditions.push(inArray(memories.category, filter.categories));
    }
    if (filter.lifecycleStates && filter.lifecycleStates.length > 0) {
      conditions.push(inArray(memories.lifecycleState, filter.lifecycleStates));
    }
    if (filter.privacyLevels && filter.privacyLevels.length > 0) {
      conditions.push(inArray(memories.privacyLevel, filter.privacyLevels));
    }

    const limit = Math.min(Math.max(filter.limit ?? 50, 1), 100);
    const offset = Math.max(filter.offset ?? 0, 0);

    return this.db
      .select()
      .from(memories)
      .where(and(...conditions))
      .orderBy(desc(memories.relevance), desc(memories.updatedAt))
      .limit(limit)
      .offset(offset)
      .all();
  }

  searchMemories(
    userId: string,
    queryText: string,
    options: { limit?: number; includeSensitive?: boolean } = {},
  ) {
    const safeLimit = Math.min(Math.max(options.limit ?? 10, 1), 50);
    const ftsQuery = buildSafeFtsQuery(queryText);
    const ftsRows: Array<{
      id: string;
      userId: string;
      category: MemoryCategory;
      content: string;
      source: string;
      confidence: number;
      relevance: number;
      lifecycleState: MemoryLifecycleState;
      privacyLevel: MemoryPrivacyLevel;
      metadataJson: string;
      createdAt: number;
      updatedAt: number;
    }> = [];

    if (ftsQuery) {
      const privacyFilter = options.includeSensitive ? '' : "AND m.privacy_level != 'sensitive'";
      const stmt = this.sqlite.prepare(`
        SELECT m.*
        FROM memories_fts f
        JOIN memories m ON m.id = f.memory_id
        WHERE f.user_id = ?
          AND m.user_id = ?
          AND m.lifecycle_state = 'active'
          ${privacyFilter}
          AND memories_fts MATCH ?
        ORDER BY bm25(memories_fts), m.relevance DESC, m.updated_at DESC
        LIMIT ?
      `);

      const rows = stmt.all(userId, userId, ftsQuery, safeLimit) as Array<{
        id: string;
        user_id: string;
        category: MemoryCategory;
        content: string;
        source: string;
        confidence: number;
        relevance: number;
        lifecycle_state: MemoryLifecycleState;
        privacy_level: MemoryPrivacyLevel;
        metadata_json: string;
        created_at: number;
        updated_at: number;
      }>;

      for (const r of rows) {
        ftsRows.push({
          id: r.id,
          userId: r.user_id,
          category: r.category,
          content: r.content,
          source: r.source,
          confidence: r.confidence,
          relevance: r.relevance,
          lifecycleState: r.lifecycle_state,
          privacyLevel: r.privacy_level,
          metadataJson: r.metadata_json,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        });
      }
    }

    // Hybrid merge with local semantic vector hits
    if (ftsRows.length >= safeLimit || !queryText.trim()) {
      return ftsRows;
    }

    const seen = new Set(ftsRows.map((r) => r.id));
    const vecHits = new SemanticVectorStore(this.db).searchTopK(
      userId,
      'memory',
      queryText,
      safeLimit * 2,
      0.22,
    );
    if (vecHits.length === 0) return ftsRows;

    const candidateIds = vecHits.map((h) => h.sourceId).filter((id) => !seen.has(id));
    if (candidateIds.length === 0) return ftsRows;

    const rowsById = new Map(
      this.db
        .select()
        .from(memories)
        .where(
          and(
            eq(memories.userId, userId),
            eq(memories.lifecycleState, 'active'),
            inArray(memories.id, candidateIds),
          ),
        )
        .all()
        .map((m) => [m.id, m]),
    );

    const combined = [...ftsRows];
    for (const hit of vecHits) {
      if (combined.length >= safeLimit) break;
      const row = rowsById.get(hit.sourceId);
      if (!row) continue;
      if (!options.includeSensitive && row.privacyLevel === 'sensitive') continue;
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      combined.push(row);
    }
    return combined;
  }

  /**
   * Bounded, privacy-aware retrieval for AI prompt context (excludes sensitive memories).
   */
  retrieveRelevantForContext(userId: string, queryText: string, maxResults = MAX_CONTEXT_MEMORIES) {
    const bounded = Math.min(Math.max(maxResults, 1), MAX_CONTEXT_MEMORIES);
    const matches = this.searchMemories(userId, queryText, {
      limit: bounded,
      includeSensitive: false,
    });
    if (matches.length > 0) {
      return matches;
    }

    // Fallback: top recent active non-sensitive high-confidence memories bounded to MAX_CONTEXT_MEMORIES
    return this.db
      .select()
      .from(memories)
      .where(
        and(
          eq(memories.userId, userId),
          eq(memories.lifecycleState, 'active'),
          ne(memories.privacyLevel, 'sensitive'),
        ),
      )
      .orderBy(desc(memories.relevance), desc(memories.confidence), desc(memories.updatedAt))
      .limit(bounded)
      .all();
  }

  updateMemory(id: string, userId: string, input: Partial<CreateMemoryInput>) {
    const existing = this.getMemoryById(id, userId);
    if (!existing) return null;

    const patch: Partial<typeof memories.$inferInsert> = {
      updatedAt: Date.now(),
    };
    if (input.category !== undefined) patch.category = input.category;
    if (input.content !== undefined) patch.content = input.content.trim();
    if (input.source !== undefined) patch.source = input.source;
    if (input.confidence !== undefined) {
      patch.confidence = Math.min(Math.max(input.confidence, 0), 1);
    }
    if (input.relevance !== undefined) {
      patch.relevance = Math.min(Math.max(input.relevance, 0), 1);
    }
    if (input.lifecycleState !== undefined) patch.lifecycleState = input.lifecycleState;
    if (input.privacyLevel !== undefined) patch.privacyLevel = input.privacyLevel;
    if (input.metadata !== undefined) patch.metadataJson = JSON.stringify(input.metadata);

    this.db
      .update(memories)
      .set(patch)
      .where(and(eq(memories.id, id), eq(memories.userId, userId)))
      .run();

    const updated = this.getMemoryById(id, userId);
    if (updated) {
      const vecStore = new SemanticVectorStore(this.db);
      if (updated.lifecycleState === 'active') {
        vecStore.upsert(userId, 'memory', updated.id, updated.content);
      } else {
        vecStore.deleteBySource(userId, 'memory', updated.id);
      }
    }
    return updated;
  }

  correctMemory(id: string, userId: string, correctedContent: string, source = 'user_correction') {
    return this.updateMemory(id, userId, {
      content: correctedContent,
      source,
      confidence: 1.0,
      lifecycleState: 'active',
    });
  }

  deleteMemory(id: string, userId: string): boolean {
    const res = this.db
      .delete(memories)
      .where(and(eq(memories.id, id), eq(memories.userId, userId)))
      .run();
    if (res.changes > 0) {
      new SemanticVectorStore(this.db).deleteBySource(userId, 'memory', id);
    }
    return res.changes > 0;
  }

  detectDuplicate(userId: string, content: string) {
    const normalized = content.trim().toLowerCase();
    const candidates = this.db
      .select()
      .from(memories)
      .where(and(eq(memories.userId, userId), eq(memories.lifecycleState, 'active')))
      .all();
    return candidates.find((m) => m.content.trim().toLowerCase() === normalized) ?? null;
  }

  /**
   * Detects active memories in the same category with significant token overlap
   * (candidate conflict without silently overwriting existing memory).
   */
  detectPotentialConflict(userId: string, content: string, category: MemoryCategory = 'fact') {
    const incomingTokens = tokenize(content);
    if (incomingTokens.size < 2) return null;

    const existing = this.db
      .select()
      .from(memories)
      .where(
        and(
          eq(memories.userId, userId),
          eq(memories.category, category),
          eq(memories.lifecycleState, 'active'),
        ),
      )
      .all();

    const normalizedIncoming = content.trim().toLowerCase();
    for (const candidate of existing) {
      if (candidate.content.trim().toLowerCase() === normalizedIncoming) continue;
      const candTokens = tokenize(candidate.content);
      let shared = 0;
      for (const tok of incomingTokens) {
        if (candTokens.has(tok)) shared++;
      }
      if (shared >= 2) {
        return candidate;
      }
    }
    return null;
  }
}
