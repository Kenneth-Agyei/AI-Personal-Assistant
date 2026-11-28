import { randomUUID } from 'crypto';
import { and, eq } from 'drizzle-orm';
import type { AssistantDatabase } from '@/db';
import { calendarConnections, calendarEvents } from '@/db/schema';
import { decryptSecret, encryptSecret } from '@/core/security/encryption';

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function getGoogleCalendarConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
  const redirectUri =
    process.env.GOOGLE_CALENDAR_REDIRECT_URI?.trim() ||
    `${process.env.APP_URL ?? 'http://localhost:3000'}/api/integrations/google-calendar/callback`;

  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri };
}

export function buildGoogleCalendarAuthUrl(config: GoogleOAuthConfig, state: string): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  const scopes = ['https://www.googleapis.com/auth/calendar.readonly', 'openid', 'email'];
  if (process.env.ENABLE_GMAIL_SEND === 'true') {
    scopes.push('https://www.googleapis.com/auth/gmail.send');
  }
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', scopes.join(' '));
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', state);
  return url.toString();
}

export function saveEncryptedCalendarConnection(
  db: AssistantDatabase,
  userId: string,
  input: {
    accountEmail: string | null;
    accessToken: string;
    refreshToken?: string | null;
  },
) {
  const accessTokenEncrypted = encryptSecret(input.accessToken);
  const refreshTokenEncrypted = input.refreshToken ? encryptSecret(input.refreshToken) : null;
  const now = Date.now();

  const existing = db
    .select()
    .from(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, 'google')))
    .get();

  if (existing) {
    db.update(calendarConnections)
      .set({
        accountEmail: input.accountEmail,
        accessTokenEncrypted,
        refreshTokenEncrypted: refreshTokenEncrypted ?? existing.refreshTokenEncrypted,
        status: 'connected',
        updatedAt: now,
      })
      .where(eq(calendarConnections.id, existing.id))
      .run();
    return existing.id;
  }

  const id = randomUUID();
  db.insert(calendarConnections)
    .values({
      id,
      userId,
      provider: 'google',
      accountEmail: input.accountEmail,
      accessTokenEncrypted,
      refreshTokenEncrypted,
      status: 'connected',
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return id;
}

export function getCalendarConnectionStatus(db: AssistantDatabase, userId: string) {
  const row = db
    .select({
      id: calendarConnections.id,
      provider: calendarConnections.provider,
      accountEmail: calendarConnections.accountEmail,
      status: calendarConnections.status,
      updatedAt: calendarConnections.updatedAt,
    })
    .from(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, 'google')))
    .get();
  return row ?? null;
}

export function disconnectGoogleCalendar(db: AssistantDatabase, userId: string): boolean {
  const res = db
    .delete(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, 'google')))
    .run();
  return res.changes > 0;
}

interface GoogleEventApiItem {
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

/**
 * Pulls upcoming events from Google Calendar into local SQLite using decrypted OAuth tokens.
 */
export async function syncGoogleCalendarEvents(
  db: AssistantDatabase,
  userId: string,
  fetcher: typeof fetch = fetch,
): Promise<{ imported: number }> {
  const conn = db
    .select()
    .from(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, 'google')))
    .get();
  if (!conn || !conn.accessTokenEncrypted) {
    throw new Error('Google Calendar is not connected');
  }

  const accessToken = decryptSecret(conn.accessTokenEncrypted);
  const timeMin = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const apiUrl = `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=25&timeMin=${encodeURIComponent(timeMin)}`;

  const res = await fetcher(apiUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Google Calendar API returned ${res.status}`);
  }

  const data = (await res.json()) as { items?: GoogleEventApiItem[] };
  let imported = 0;
  const now = Date.now();

  for (const item of data.items ?? []) {
    const startStr = item.start?.dateTime ?? item.start?.date;
    const endStr = item.end?.dateTime ?? item.end?.date;
    if (!startStr || !endStr) continue;
    const startTime = Date.parse(startStr);
    const endTime = Date.parse(endStr);
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) continue;

    db.insert(calendarEvents)
      .values({
        id: randomUUID(),
        userId,
        connectionId: conn.id,
        title: (item.summary ?? 'Untitled event').slice(0, 200),
        description: item.description ?? null,
        startTime,
        endTime,
        timezone: 'UTC',
        location: item.location ?? null,
        status: item.status === 'cancelled' ? 'cancelled' : 'confirmed',
        createdAt: now,
        updatedAt: now,
      })
      .run();
    imported++;
  }

  return { imported };
}
