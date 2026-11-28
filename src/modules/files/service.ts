import type Database from 'better-sqlite3';
import { createHash, randomUUID } from 'crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { basename, extname, join, resolve } from 'path';
import type { AssistantDatabase } from '@/db';
import { documentChunks, files } from '@/db/schema';
import { SemanticVectorStore } from '@/core/memory/embeddings';
import { extractTextFromPdfBuffer } from './pdf';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB local-first limit

const TEXT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.markdown',
  '.csv',
  '.json',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.py',
  '.html',
  '.css',
  '.xml',
  '.yaml',
  '.yml',
  '.log',
]);

function isExtractableText(fileName: string, mimeType: string): boolean {
  if (mimeType.startsWith('text/')) return true;
  if (mimeType === 'application/json' || mimeType === 'application/xml') return true;
  return TEXT_EXTENSIONS.has(extname(fileName).toLowerCase());
}

function chunkText(text: string, maxChars = 800, overlap = 120): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    const end = Math.min(start + maxChars, normalized.length);
    chunks.push(normalized.slice(start, end));
    if (end >= normalized.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}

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

export class FileService {
  constructor(
    private readonly db: AssistantDatabase,
    private readonly sqlite: Database.Database,
    private readonly storageRoot = process.env.FILES_DIR ?? './data/files',
  ) {}

  private getUserDir(userId: string): string {
    const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
    const root = resolve(/*turbopackIgnore: true*/ process.cwd(), this.storageRoot);
    const dir = resolve(root, safeUserId);
    if (!dir.startsWith(`${root}`)) {
      throw new Error('Invalid user storage path');
    }
    mkdirSync(dir, { recursive: true });
    return dir;
  }

  uploadFile(userId: string, input: { originalName: string; mimeType: string; buffer: Buffer }) {
    if (input.buffer.length === 0) {
      throw new Error('Cannot upload an empty file');
    }
    if (input.buffer.length > MAX_UPLOAD_BYTES) {
      throw new Error(`File exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes`);
    }

    const id = randomUUID();
    const cleanName = basename(input.originalName).slice(0, 200) || 'untitled';
    const ext = extname(cleanName)
      .replace(/[^a-zA-Z0-9.]/g, '')
      .slice(0, 16);
    const dir = this.getUserDir(userId);
    const storagePath = join(dir, `${id}${ext}`);
    const sha256 = createHash('sha256').update(input.buffer).digest('hex');

    writeFileSync(storagePath, input.buffer);

    const isPdf =
      input.mimeType === 'application/pdf' || extname(cleanName).toLowerCase() === '.pdf';
    const extractable = isExtractableText(cleanName, input.mimeType) || isPdf;
    const now = Date.now();
    let extractionStatus: 'extracted' | 'unsupported_binary' | 'failed' = 'unsupported_binary';
    let summary: string | null = null;
    let chunks: string[] = [];

    if (extractable) {
      try {
        const text = isPdf ? extractTextFromPdfBuffer(input.buffer) : input.buffer.toString('utf8');
        chunks = chunkText(text);
        extractionStatus = 'extracted';
        summary = chunks[0]?.slice(0, 240) ?? null;
      } catch {
        extractionStatus = 'failed';
      }
    }

    const record = {
      id,
      userId,
      originalName: cleanName,
      mimeType: input.mimeType || 'application/octet-stream',
      sizeBytes: input.buffer.length,
      storagePath,
      sha256,
      extractionStatus,
      summary,
      createdAt: now,
      updatedAt: now,
    };

    this.db.insert(files).values(record).run();

    const vecStore = new SemanticVectorStore(this.db);
    chunks.forEach((content, index) => {
      const chunkId = randomUUID();
      this.db
        .insert(documentChunks)
        .values({
          id: chunkId,
          fileId: id,
          userId,
          chunkIndex: index,
          content,
          createdAt: now,
        })
        .run();
      vecStore.upsert(userId, 'document_chunk', chunkId, content);
    });

    return { ...record, chunkCount: chunks.length };
  }

  listFiles(userId: string) {
    return this.db
      .select()
      .from(files)
      .where(eq(files.userId, userId))
      .orderBy(desc(files.createdAt))
      .all();
  }

  getFileWithChunks(fileId: string, userId: string) {
    const file = this.db
      .select()
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .get();
    if (!file) return null;

    const chunks = this.db
      .select()
      .from(documentChunks)
      .where(and(eq(documentChunks.fileId, fileId), eq(documentChunks.userId, userId)))
      .orderBy(asc(documentChunks.chunkIndex))
      .all();

    return { ...file, chunks };
  }

  searchChunks(userId: string, queryText: string, limit = 10) {
    const ftsQuery = buildSafeFtsQuery(queryText);
    const safeLimit = Math.min(Math.max(limit, 1), 30);
    const results: Array<{
      chunkId: string;
      fileId: string;
      fileName: string;
      chunkIndex: number;
      content: string;
    }> = [];

    if (ftsQuery) {
      const stmt = this.sqlite.prepare(`
        SELECT c.id, c.file_id, c.chunk_index, c.content, f.original_name
        FROM document_chunks_fts fts
        JOIN document_chunks c ON c.id = fts.chunk_id
        JOIN files f ON f.id = c.file_id
        WHERE fts.user_id = ? AND c.user_id = ? AND document_chunks_fts MATCH ?
        ORDER BY bm25(document_chunks_fts)
        LIMIT ?
      `);

      const rows = stmt.all(userId, userId, ftsQuery, safeLimit) as Array<{
        id: string;
        file_id: string;
        chunk_index: number;
        content: string;
        original_name: string;
      }>;

      for (const r of rows) {
        results.push({
          chunkId: r.id,
          fileId: r.file_id,
          fileName: r.original_name,
          chunkIndex: r.chunk_index,
          content: r.content,
        });
      }
    }

    if (results.length >= safeLimit || !queryText.trim()) return results;

    const seen = new Set(results.map((r) => r.chunkId));
    const vecHits = new SemanticVectorStore(this.db).searchTopK(
      userId,
      'document_chunk',
      queryText,
      safeLimit * 2,
      0.22,
    );
    const missingIds = vecHits.map((h) => h.sourceId).filter((id) => !seen.has(id));
    if (missingIds.length === 0) return results;

    const chunkRows = this.db
      .select({
        chunkId: documentChunks.id,
        fileId: documentChunks.fileId,
        chunkIndex: documentChunks.chunkIndex,
        content: documentChunks.content,
        fileName: files.originalName,
      })
      .from(documentChunks)
      .innerJoin(files, eq(files.id, documentChunks.fileId))
      .where(and(eq(documentChunks.userId, userId), inArray(documentChunks.id, missingIds)))
      .all();

    const byId = new Map(chunkRows.map((c) => [c.chunkId, c]));
    for (const hit of vecHits) {
      if (results.length >= safeLimit) break;
      const item = byId.get(hit.sourceId);
      if (!item || seen.has(item.chunkId)) continue;
      seen.add(item.chunkId);
      results.push(item);
    }
    return results;
  }

  deleteFile(fileId: string, userId: string): boolean {
    const existing = this.db
      .select()
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .get();
    if (!existing) return false;

    const chunkIds = this.db
      .select({ id: documentChunks.id })
      .from(documentChunks)
      .where(and(eq(documentChunks.fileId, fileId), eq(documentChunks.userId, userId)))
      .all()
      .map((c) => c.id);

    const res = this.db
      .delete(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .run();

    if (res.changes > 0) {
      const vecStore = new SemanticVectorStore(this.db);
      for (const cid of chunkIds) vecStore.deleteBySource(userId, 'document_chunk', cid);
      rmSync(existing.storagePath, { force: true });
      return true;
    }
    return false;
  }
}
