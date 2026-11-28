import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';
import { buildGoogleCalendarAuthUrl, getGoogleCalendarConfig } from '@/modules/calendar/google';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const config = getGoogleCalendarConfig();
  if (!config) {
    return jsonError(
      'Google Calendar OAuth client credentials are not configured',
      'NOT_CONFIGURED',
      503,
    );
  }

  const state = randomBytes(24).toString('hex');
  const authUrl = buildGoogleCalendarAuthUrl(config, state);
  const res = NextResponse.redirect(authUrl);
  res.cookies.set('google_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return res;
}
