import type Database from 'better-sqlite3';
import { createHash, randomUUID } from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { basename, extname, join, resolve } from 'path';
import type { AssistantDatabase } from '@/db';
import { documentChunks, files } from '@/db/schema';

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

    const extractable = isExtractableText(cleanName, input.mimeType);
    const now = Date.now();
    let extractionStatus: 'extracted' | 'unsupported_binary' | 'failed' = 'unsupported_binary';
    let summary: string | null = null;
    let chunks: string[] = [];

    if (extractable) {
      try {
        const text = input.buffer.toString('utf8');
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

    chunks.forEach((content, index) => {
      this.db
        .insert(documentChunks)
        .values({
          id: randomUUID(),
          fileId: id,
          userId,
          chunkIndex: index,
          content,
          createdAt: now,
        })
        .run();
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
    if (!ftsQuery) return [];
    const safeLimit = Math.min(Math.max(limit, 1), 30);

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

    return rows.map((r) => ({
      chunkId: r.id,
      fileId: r.file_id,
      fileName: r.original_name,
      chunkIndex: r.chunk_index,
      content: r.content,
    }));
  }

  deleteFile(fileId: string, userId: string): boolean {
    const existing = this.db
      .select()
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .get();
    if (!existing) return false;

    const res = this.db
      .delete(files)
      .where(and(eq(files.id, fileId), eq(files.userId, userId)))
      .run();

    if (res.changes > 0) {
      rmSync(existing.storagePath, { force: true });
      return true;
    }
    return false;
  }
}
