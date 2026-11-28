import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { createConversation, listConversations } from '@/core/orchestrator/chat';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const createConvSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ conversations: listConversations(db, auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createConvSchema);
  if (!parsed.ok) return parsed.response;

  const conversation = createConversation(db, auth.user.id, parsed.data.title);
  return NextResponse.json({ conversation }, { status: 201 });
}
