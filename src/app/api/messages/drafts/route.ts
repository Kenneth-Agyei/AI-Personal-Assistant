import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { CommunicationService } from '@/modules/communication/service';

const createDraftSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('birthday'),
    personId: z.string().trim().min(1),
    channel: z.enum(['email', 'whatsapp']).default('whatsapp'),
  }),
  z.object({
    mode: z.literal('custom'),
    personId: z.string().trim().min(1).nullable().optional(),
    channel: z.enum(['email', 'whatsapp']),
    recipient: z.string().trim().min(1).max(200),
    subject: z.string().trim().max(200).nullable().optional(),
    body: z.string().trim().min(1).max(4000),
  }),
]);

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ drafts: new CommunicationService(db).listDrafts(auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createDraftSchema);
  if (!parsed.ok) return parsed.response;

  const comm = new CommunicationService(db);
  if (parsed.data.mode === 'birthday') {
    const draft = comm.draftBirthdayMessage(
      auth.user.id,
      parsed.data.personId,
      parsed.data.channel,
    );
    if (!draft) return jsonError('Contact not found', 'NOT_FOUND', 404);
    return NextResponse.json({ draft }, { status: 201 });
  }

  const draft = comm.createDraft(auth.user.id, parsed.data);
  return NextResponse.json({ draft }, { status: 201 });
}
