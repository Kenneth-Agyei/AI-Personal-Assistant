import { randomUUID } from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { researchSessions, researchSources } from '@/db/schema';

export type SourceReliability = 'primary' | 'secondary' | 'unverified';
export type SourceType = 'url' | 'file' | 'note';

export class ResearchService {
  constructor(private readonly db: AssistantDatabase) {}

  createSession(
    userId: string,
    input: { title: string; question: string; status?: 'draft' | 'active' | 'completed' },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      title: input.title.trim(),
      question: input.question.trim(),
      status: input.status ?? ('active' as const),
      reportMarkdown: null,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(researchSessions).values(record).run();
    return record;
  }

  listSessions(userId: string) {
    return this.db
      .select()
      .from(researchSessions)
      .where(eq(researchSessions.userId, userId))
      .orderBy(desc(researchSessions.updatedAt))
      .all();
  }

  getSessionWithSources(sessionId: string, userId: string) {
    const session = this.db
      .select()
      .from(researchSessions)
      .where(and(eq(researchSessions.id, sessionId), eq(researchSessions.userId, userId)))
      .get();
    if (!session) return null;

    const sources = this.db
      .select()
      .from(researchSources)
      .where(and(eq(researchSources.sessionId, sessionId), eq(researchSources.userId, userId)))
      .orderBy(asc(researchSources.createdAt))
      .all();

    return { ...session, sources };
  }

  addSource(
    userId: string,
    sessionId: string,
    input: {
      title: string;
      sourceType: SourceType;
      url?: string | null;
      fileId?: string | null;
      excerpt: string;
      reliability?: SourceReliability;
    },
  ) {
    const session = this.db
      .select({ id: researchSessions.id })
      .from(researchSessions)
      .where(and(eq(researchSessions.id, sessionId), eq(researchSessions.userId, userId)))
      .get();
    if (!session) return null;

    const now = Date.now();
    const record = {
      id: randomUUID(),
      sessionId,
      userId,
      title: input.title.trim(),
      sourceType: input.sourceType,
      url: input.url ?? null,
      fileId: input.fileId ?? null,
      excerpt: input.excerpt.trim(),
      reliability: input.reliability ?? ('secondary' as const),
      createdAt: now,
    };
    this.db.insert(researchSources).values(record).run();
    this.db
      .update(researchSessions)
      .set({ updatedAt: now })
      .where(eq(researchSessions.id, sessionId))
      .run();
    return record;
  }

  deleteSource(sourceId: string, userId: string): boolean {
    const res = this.db
      .delete(researchSources)
      .where(and(eq(researchSources.id, sourceId), eq(researchSources.userId, userId)))
      .run();
    return res.changes > 0;
  }

  /**
   * Builds a deterministic, citation-grounded report from verified session sources.
   * Explicitly separates sourced evidence from unverified items so citations are never fabricated.
   */
  compileReport(sessionId: string, userId: string, synthesisNotes?: string) {
    const full = this.getSessionWithSources(sessionId, userId);
    if (!full) return null;

    const lines: string[] = [
      `# ${full.title}`,
      '',
      `**Research Question:** ${full.question}`,
      '',
      '## Sourced Findings',
    ];

    if (full.sources.length === 0) {
      lines.push('_No sources attached yet._');
    } else {
      full.sources.forEach((src, i) => {
        const ref = src.url ? ` (${src.url})` : src.fileId ? ` (file:${src.fileId})` : '';
        lines.push(`${i + 1}. **[${src.reliability.toUpperCase()}] ${src.title}**${ref}`);
        lines.push(`   > ${src.excerpt}`);
      });
    }

    if (synthesisNotes?.trim()) {
      lines.push('', '## Synthesis & Inference', synthesisNotes.trim());
    }

    const reportMarkdown = lines.join('\n');
    const now = Date.now();
    this.db
      .update(researchSessions)
      .set({ reportMarkdown, status: 'completed', updatedAt: now })
      .where(and(eq(researchSessions.id, sessionId), eq(researchSessions.userId, userId)))
      .run();

    return this.getSessionWithSources(sessionId, userId);
  }

  deleteSession(sessionId: string, userId: string): boolean {
    const res = this.db
      .delete(researchSessions)
      .where(and(eq(researchSessions.id, sessionId), eq(researchSessions.userId, userId)))
      .run();
    return res.changes > 0;
  }
}
