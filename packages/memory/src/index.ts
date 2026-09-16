import { Pool } from "pg";
import { pool } from "../db/src/index";

export interface Memory {
  id: string;
  user_id: string;
  category: string;
  content: string;
  source?: string;
  confidence: number;
  relevance: number;
  lifecycle_state: string;
  privacy_level: string;
  created_at: Date;
  updated_at: Date;
  metadata: Record<string, unknown>;
}

export interface MemoryInput {
  category?: string;
  content: string;
  source?: string;
  confidence?: number;
  relevance?: number;
  lifecycle_state?: string;
  privacy_level?: string;
  metadata?: Record<string, unknown>;
}

export interface MemoryFilter {
  user_id: string;
  categories?: string[];
  lifecycle_states?: string[];
  privacy_levels?: string[];
  source?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export class MemoryService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async createMemory(userId: string, input: MemoryInput): Promise<Memory> {
    const {
      category = "fact",
      content,
      source,
      confidence = 1.0,
      relevance = 0.5,
      lifecycle_state = "active",
      privacy_level = "private",
      metadata = {},
    } = input;

    const result = await this.pool.query(
      `INSERT INTO memories (user_id, category, content, source, confidence, relevance, lifecycle_state, privacy_level, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [userId, category, content, source, confidence, relevance, lifecycle_state, privacy_level, JSON.stringify(metadata)]
    );

    return result.rows[0];
  }

  async getMemoryById(id: string, userId: string): Promise<Memory | null> {
    const result = await this.pool.query(
      `SELECT * FROM memories WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    return result.rows[0] || null;
  }

  async getMemoriesByFilter(filter: MemoryFilter): Promise<Memory[]> {
    let query = `SELECT * FROM memories WHERE user_id = $1`;
    const values: any[] = [filter.user_id];
    let idx = 2;

    if (filter.categories && filter.categories.length > 0) {
      query += ` AND category = ANY($${idx})`;
      values.push(filter.categories);
      idx++;
    }

    if (filter.lifecycle_states && filter.lifecycle_states.length > 0) {
      query += ` AND lifecycle_state = ANY($${idx})`;
      values.push(filter.lifecycle_states);
      idx++;
    }

    if (filter.privacy_levels && filter.privacy_levels.length > 0) {
      query += ` AND privacy_level = ANY($${idx})`;
      values.push(filter.privacy_levels);
      idx++;
    }

    if (filter.source) {
      query += ` AND source = $${idx}`;
      values.push(filter.source);
      idx++;
    }

    if (filter.startDate) {
      query += ` AND created_at >= $${idx}`;
      values.push(filter.startDate);
      idx++;
    }

    if (filter.endDate) {
      query += ` AND created_at <= $${idx}`;
      values.push(filter.endDate);
      idx++;
    }

    query += ` ORDER BY relevance DESC, created_at DESC`;

    if (filter.limit) {
      query += ` LIMIT $${idx}`;
      values.push(filter.limit);
      idx++;
    }

    if (filter.offset) {
      query += ` OFFSET $${idx}`;
      values.push(filter.offset);
      idx++;
    }

    const result = await this.pool.query(query, values);
    return result.rows;
  }

  async searchMemories(userId: string, queryText: string, limit = 10): Promise<Memory[]> {
    const result = await this.pool.query(
      `SELECT *, ts_rank_cd(to_tsvector('english', content), plainto_tsquery('english', $2)) AS rank
       FROM memories
       WHERE user_id = $1
         AND to_tsvector('english', content) @@ plainto_tsquery('english', $2)
         AND lifecycle_state = 'active'
       ORDER BY rank DESC
       LIMIT $3`,
      [userId, queryText, limit]
    );
    return result.rows;
  }

  async retrieveRelevantMemories(userId: string, context: string, maxResults = 5): Promise<Memory[]> {
    return this.searchMemories(userId, context, maxResults);
  }

  async updateMemory(id: string, userId: string, input: Partial<MemoryInput>): Promise<Memory | null> {
    const fields: string[] = [];
    const values: any[] = [userId];
    let idx = 2;

    if (input.category !== undefined) {
      fields.push(`category = $${idx}`);
      values.push(input.category);
      idx++;
    }
    if (input.content !== undefined) {
      fields.push(`content = $${idx}`);
      values.push(input.content);
      idx++;
    }
    if (input.source !== undefined) {
      fields.push(`source = $${idx}`);
      values.push(input.source);
      idx++;
    }
    if (input.confidence !== undefined) {
      fields.push(`confidence = $${idx}`);
      values.push(input.confidence);
      idx++;
    }
    if (input.relevance !== undefined) {
      fields.push(`relevance = $${idx}`);
      values.push(input.relevance);
      idx++;
    }
    if (input.lifecycle_state !== undefined) {
      fields.push(`lifecycle_state = $${idx}`);
      values.push(input.lifecycle_state);
      idx++;
    }
    if (input.privacy_level !== undefined) {
      fields.push(`privacy_level = $${idx}`);
      values.push(input.privacy_level);
      idx++;
    }
    if (input.metadata !== undefined) {
      fields.push(`metadata = $${idx}`);
      values.push(JSON.stringify(input.metadata));
      idx++;
    }

    if (fields.length === 0) {
      return this.getMemoryById(id, userId);
    }

    values.push(id);
    const query = `UPDATE memories SET ${fields.join(", ")}, updated_at = NOW() WHERE user_id = $1 AND id = $${idx} RETURNING *`;
    const result = await this.pool.query(query, values);
    return result.rows[0] || null;
  }

  async correctMemory(id: string, userId: string, correctedContent: string, source?: string): Promise<Memory | null> {
    return this.updateMemory(id, userId, {
      content: correctedContent,
      source: source || "user_correction",
      confidence: 1.0,
      lifecycle_state: "active",
    });
  }

  async deleteMemory(id: string, userId: string): Promise<boolean> {
    const result = await this.pool.query(
      `DELETE FROM memories WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    return (result.rowCount || 0) > 0;
  }

  async detectDuplicate(userId: string, content: string): Promise<Memory | null> {
    const result = await this.pool.query(
      `SELECT * FROM memories WHERE user_id = $1 AND content = $2 AND lifecycle_state = 'active' LIMIT 1`,
      [userId, content]
    );
    return result.rows[0] || null;
  }

  async detectConflict(userId: string, content: string, category?: string): Promise<Memory | null> {
    const result = await this.pool.query(
      `SELECT * FROM memories WHERE user_id = $1 AND category = $2 AND lifecycle_state = 'active' AND content <> $3 LIMIT 1`,
      [userContinue with AI integration.Id, category || "fact", content]
    );
    return result.rows[0] || null;
  }

  async getMemoryCountByUserId(userId: string): Promise<number> {
    const result = await this.pool.query(
      `SELECT COUNT(*) FROM memories WHERE user_id = $1`,
      [userId]
    );
    return parseInt(result.rows[0].count, 10);
  }
}

export const memoryService = new MemoryService(pool);
