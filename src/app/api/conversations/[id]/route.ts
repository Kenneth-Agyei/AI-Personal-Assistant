import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { deleteConversation, getConversationWithMessages } from '@/core/orchestrator/chat';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const conversation = getConversationWithMessages(db, id, auth.user.id);
  if (!conversation) return jsonError('Conversation not found', 'NOT_FOUND', 404);

  return NextResponse.json({ conversation });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await context.params;
  const deleted = deleteConversation(db, id, auth.user.id);
  if (!deleted) return jsonError('Conversation not found', 'NOT_FOUND', 404);

  return NextResponse.json({ ok: true });
}
