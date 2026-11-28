import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { clearSessionCookie, getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { deleteUserAccount } from '@/modules/privacy/service';

const deleteAccountSchema = z.object({
  confirmPhrase: z.literal('DELETE MY ACCOUNT'),
});

export async function DELETE(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, deleteAccountSchema);
  if (!parsed.ok) return parsed.response;

  deleteUserAccount(db, auth.user.id);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
