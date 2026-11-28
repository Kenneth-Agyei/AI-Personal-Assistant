import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import {
  getGoogleCalendarConfig,
  saveEncryptedCalendarConnection,
} from '@/modules/calendar/google';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  const appUrl = process.env.APP_URL ?? 'http://localhost:3000';

  if (!auth) {
    return NextResponse.redirect(`${appUrl}/login`);
  }

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookieStore = await cookies();
  const expectedState = cookieStore.get('google_oauth_state')?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${appUrl}/calendar?oauthError=invalid_state`);
  }

  const config = getGoogleCalendarConfig();
  if (!config) {
    return NextResponse.redirect(`${appUrl}/calendar?oauthError=not_configured`);
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${appUrl}/calendar?oauthError=token_exchange_failed`);
    }

    const tokens = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
    };
    if (!tokens.access_token) {
      return NextResponse.redirect(`${appUrl}/calendar?oauthError=missing_access_token`);
    }

    let accountEmail: string | null = null;
    try {
      const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (userRes.ok) {
        const info = (await userRes.json()) as { email?: string };
        accountEmail = info.email ?? null;
      }
    } catch {
      // Optional userinfo lookup
    }

    const connId = saveEncryptedCalendarConnection(db, auth.user.id, {
      accountEmail,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? null,
    });

    recordAuditEvent(db, {
      userId: auth.user.id,
      sessionId: auth.session.id,
      action: 'calendar.google_connect',
      resourceType: 'calendar_connection',
      resourceId: connId,
      status: 'executed',
      metadata: { accountEmail },
    });

    const res = NextResponse.redirect(`${appUrl}/calendar?connected=google`);
    res.cookies.delete('google_oauth_state');
    return res;
  } catch {
    return NextResponse.redirect(`${appUrl}/calendar?oauthError=encryption_or_server_error`);
  }
}
