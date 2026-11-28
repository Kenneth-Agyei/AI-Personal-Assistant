import { randomUUID } from 'crypto';
import { and, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { semanticVectors } from '@/db/schema';

const VECTOR_DIMENSIONS = 128;

/**
 * Generates a normalized 128-dimensional local semantic embedding using word + character trigram hashing.
 * Runs deterministically in pure TypeScript with zero native bindings or external API calls.
 */
export function computeTextVector(text: string): number[] {
  const vec = new Array<number>(VECTOR_DIMENSIONS).fill(0);
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return vec;

  const words = normalized.split(' ').filter(Boolean);
  for (const word of words) {
    hashTokenInto(vec, `w:${word}`, 2.0);
    if (word.length >= 4) {
      for (let i = 0; i <= word.length - 3; i++) {
        hashTokenInto(vec, `g:${word.slice(i, i + 3)}`, 1.0);
      }
    }
  }

  let normSq = 0;
  for (let i = 0; i < vec.length; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) {
      vec[i] = Math.round((vec[i] / norm) * 100000) / 100000;
    }
  }
  return vec;
}

function hashTokenInto(vec: number[], token: string, weight: number) {
  let h1 = 2166136261;
  let h2 = 5381;
  for (let i = 0; i < token.length; i++) {
    const c = token.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 16777619);
    h2 = Math.imul(h2, 33) ^ c;
  }
  const idx = Math.abs(h1) % VECTOR_DIMENSIONS;
  const sign = (h2 & 1) === 0 ? 1 : -1;
  vec[idx] += sign * weight;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export class SemanticVectorStore {
  constructor(private readonly db: AssistantDatabase) {}

  upsert(userId: string, sourceType: 'memory' | 'document_chunk', sourceId: string, text: string) {
    const vector = computeTextVector(text);
    const now = Date.now();
    const existing = this.db
      .select({ id: semanticVectors.id })
      .from(semanticVectors)
      .where(
        and(
          eq(semanticVectors.userId, userId),
          eq(semanticVectors.sourceType, sourceType),
          eq(semanticVectors.sourceId, sourceId),
        ),
      )
      .get();

    if (existing) {
      this.db
        .update(semanticVectors)
        .set({
          dimensions: VECTOR_DIMENSIONS,
          vectorJson: JSON.stringify(vector),
          updatedAt: now,
        })
        .where(eq(semanticVectors.id, existing.id))
        .run();
      return existing.id;
    }

    const id = randomUUID();
    this.db
      .insert(semanticVectors)
      .values({
        id,
        userId,
        sourceType,
        sourceId,
        dimensions: VECTOR_DIMENSIONS,
        vectorJson: JSON.stringify(vector),
        updatedAt: now,
      })
      .run();
    return id;
  }

  deleteBySource(userId: string, sourceType: 'memory' | 'document_chunk', sourceId: string) {
    this.db
      .delete(semanticVectors)
      .where(
        and(
          eq(semanticVectors.userId, userId),
          eq(semanticVectors.sourceType, sourceType),
          eq(semanticVectors.sourceId, sourceId),
        ),
      )
      .run();
  }

  searchTopK(
    userId: string,
    sourceType: 'memory' | 'document_chunk',
    queryText: string,
    k = 10,
    minScore = 0.2,
  ): Array<{ sourceId: string; score: number }> {
    const queryVec = computeTextVector(queryText);
    const rows = this.db
      .select()
      .from(semanticVectors)
      .where(and(eq(semanticVectors.userId, userId), eq(semanticVectors.sourceType, sourceType)))
      .all();

    const scored: Array<{ sourceId: string; score: number }> = [];
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.vectorJson) as number[];
        const score = cosineSimilarity(queryVec, parsed);
        if (score >= minScore) {
          scored.push({ sourceId: row.sourceId, score });
        }
      } catch {
        // Ignore malformed vectors
      }
    }

    return scored.sort((a, b) => b.score - a.score).slice(0, k);
  }
}
