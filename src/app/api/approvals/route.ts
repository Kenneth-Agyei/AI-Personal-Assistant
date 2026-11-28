import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';
import { listSessionApprovals } from '@/core/security/approvals';
import { getAuthContext } from '@/core/security/session';
import { jsonError } from '@/lib/http';

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const items = listSessionApprovals(db, auth.user.id, auth.session.id);
  return NextResponse.json({ approvals: items });
}
