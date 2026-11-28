import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import {
  grantProviderConsent,
  hasActiveProviderConsent,
  PROMPT_EGRESS_DISCLOSURE_VERSION,
  revokeProviderConsent,
} from '@/core/security/consent';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const SUPPORTED_PROVIDERS = ['openai', 'anthropic', 'google'] as const;

const consentSchema = z.object({
  provider: z.enum(SUPPORTED_PROVIDERS),
  action: z.enum(['grant', 'revoke']).default('grant'),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const consents = SUPPORTED_PROVIDERS.map((provider) => ({
    provider,
    consented: hasActiveProviderConsent(db, auth.user.id, provider),
    disclosureVersion: PROMPT_EGRESS_DISCLOSURE_VERSION,
  }));

  return NextResponse.json({ consents });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const parsed = await parseJsonBody(req, consentSchema);
  if (!parsed.ok) return parsed.response;

  if (parsed.data.action === 'revoke') {
    const revoked = revokeProviderConsent(db, auth.user.id, parsed.data.provider);
    return NextResponse.json({
      ok: true,
      provider: parsed.data.provider,
      consented: false,
      revoked,
    });
  }

  const record = grantProviderConsent(db, auth.user.id, parsed.data.provider);
  return NextResponse.json({ ok: true, consented: true, consent: record });
}
