import { randomUUID } from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { messageDrafts, people } from '@/db/schema';

export class CommunicationService {
  constructor(private readonly db: AssistantDatabase) {}

  createPerson(
    userId: string,
    input: {
      name: string;
      relationship?: string;
      email?: string | null;
      phone?: string | null;
      birthday?: string | null;
      notes?: string | null;
    },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      name: input.name.trim(),
      relationship: input.relationship?.trim() || 'contact',
      email: input.email ?? null,
      phone: input.phone ?? null,
      birthday: input.birthday ?? null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(people).values(record).run();
    return record;
  }

  listPeople(userId: string) {
    return this.db
      .select()
      .from(people)
      .where(eq(people.userId, userId))
      .orderBy(asc(people.name))
      .all();
  }

  deletePerson(id: string, userId: string): boolean {
    const res = this.db
      .delete(people)
      .where(and(eq(people.id, id), eq(people.userId, userId)))
      .run();
    return res.changes > 0;
  }

  /**
   * Lists contacts whose MM-DD birthday occurs within the next `daysAhead` days.
   */
  getUpcomingBirthdays(userId: string, daysAhead = 30, now = new Date()) {
    const contacts = this.listPeople(userId).filter((p) => Boolean(p.birthday));
    const matches: Array<(typeof contacts)[number] & { daysUntil: number }> = [];

    for (const c of contacts) {
      const m = c.birthday?.match(/(\d{2})-(\d{2})$/);
      if (!m) continue;
      const month = Number(m[1]) - 1;
      const day = Number(m[2]);
      const candidate = new Date(now.getFullYear(), month, day);
      if (
        candidate.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
      ) {
        candidate.setFullYear(now.getFullYear() + 1);
      }
      const diffDays = Math.round(
        (candidate.getTime() -
          new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
          86400000,
      );
      if (diffDays <= daysAhead) {
        matches.push({ ...c, daysUntil: diffDays });
      }
    }

    return matches.sort((a, b) => a.daysUntil - b.daysUntil);
  }

  createDraft(
    userId: string,
    input: {
      personId?: string | null;
      channel: 'email' | 'whatsapp';
      recipient: string;
      subject?: string | null;
      body: string;
    },
  ) {
    const now = Date.now();
    const record = {
      id: randomUUID(),
      userId,
      personId: input.personId ?? null,
      channel: input.channel,
      recipient: input.recipient.trim(),
      subject: input.subject ?? null,
      body: input.body.trim(),
      status: 'draft' as const,
      createdAt: now,
      updatedAt: now,
    };
    this.db.insert(messageDrafts).values(record).run();
    return record;
  }

  listDrafts(userId: string) {
    return this.db
      .select()
      .from(messageDrafts)
      .where(eq(messageDrafts.userId, userId))
      .orderBy(desc(messageDrafts.updatedAt))
      .all();
  }

  /**
   * Generates a personalized birthday message draft without sending automatically.
   */
  draftBirthdayMessage(
    userId: string,
    personId: string,
    channel: 'email' | 'whatsapp' = 'whatsapp',
  ) {
    const person = this.db
      .select()
      .from(people)
      .where(and(eq(people.id, personId), eq(people.userId, userId)))
      .get();
    if (!person) return null;

    const recipient =
      channel === 'email'
        ? (person.email ?? person.name)
        : (person.phone ?? person.email ?? person.name);

    return this.createDraft(userId, {
      personId: person.id,
      channel,
      recipient,
      subject: channel === 'email' ? `Happy Birthday, ${person.name}!` : null,
      body: `Happy Birthday, ${person.name}! Wishing you a wonderful year ahead.`,
    });
  }

  deleteDraft(id: string, userId: string): boolean {
    const res = this.db
      .delete(messageDrafts)
      .where(and(eq(messageDrafts.id, id), eq(messageDrafts.userId, userId)))
      .run();
    return res.changes > 0;
  }
}
