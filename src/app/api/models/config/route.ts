import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getUserModelConfig, upsertUserModelConfig } from '@/core/ai/models';
import { recordAuditEvent } from '@/core/security/audit';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const modelConfigSchema = z.object({
  provider: z.enum(['openai', 'anthropic', 'google', 'ollama']),
  model: z.string().trim().min(1).max(120),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().min(64).max(32768).default(2048),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ config: getUserModelConfig(db, auth.user.id) });
}

export async function PUT(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, modelConfigSchema);
  if (!parsed.ok) return parsed.response;

  const config = upsertUserModelConfig(db, auth.user.id, parsed.data);
  recordAuditEvent(db, {
    userId: auth.user.id,
    sessionId: auth.session.id,
    action: 'model_config.update',
    resourceType: 'model_config',
    status: 'executed',
    metadata: { ...config },
  });
  return NextResponse.json({ config });
}
