import { randomUUID } from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { calendarConnections, messageDrafts, people } from '@/db/schema';
import { decryptSecret } from '@/core/security/encryption';

export class ConnectorNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConnectorNotConfiguredError';
  }
}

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

  /**
   * Dispatches an approved message draft via Gmail API or WhatsApp Cloud API.
   * Never marks as sent unless the external connector responds with 2xx.
   */
  async sendDraft(userId: string, draftId: string, fetcher: typeof fetch = fetch) {
    const draft = this.db
      .select()
      .from(messageDrafts)
      .where(and(eq(messageDrafts.id, draftId), eq(messageDrafts.userId, userId)))
      .get();
    if (!draft) {
      throw new Error('Message draft not found');
    }
    if (draft.status === 'sent') {
      return draft;
    }

    if (draft.channel === 'email') {
      const conn = this.db
        .select()
        .from(calendarConnections)
        .where(
          and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, 'google')),
        )
        .get();
      if (!conn?.accessTokenEncrypted) {
        throw new ConnectorNotConfiguredError(
          'Google OAuth connection required to dispatch emails via Gmail API.',
        );
      }

      const accessToken = decryptSecret(conn.accessTokenEncrypted);
      const mime = [
        `To: ${draft.recipient}`,
        `Subject: ${draft.subject || 'Message from Kenny AI'}`,
        'Content-Type: text/plain; charset=utf-8',
        '',
        draft.body,
      ].join('\r\n');
      const raw = Buffer.from(mime, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const res = await fetcher('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      });
      if (!res.ok) {
        throw new Error(`Gmail API returned ${res.status}`);
      }
    } else {
      const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
      const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
      if (!token || !phoneId) {
        throw new ConnectorNotConfiguredError(
          'WhatsApp Cloud API credentials (WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID) are not configured.',
        );
      }
      const res = await fetcher(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: draft.recipient,
          type: 'text',
          text: { body: draft.body },
        }),
      });
      if (!res.ok) {
        throw new Error(`WhatsApp Cloud API returned ${res.status}`);
      }
    }

    const updatedAt = Date.now();
    this.db
      .update(messageDrafts)
      .set({ status: 'sent', updatedAt })
      .where(and(eq(messageDrafts.id, draftId), eq(messageDrafts.userId, userId)))
      .run();

    return { ...draft, status: 'sent' as const, updatedAt };
  }
}
