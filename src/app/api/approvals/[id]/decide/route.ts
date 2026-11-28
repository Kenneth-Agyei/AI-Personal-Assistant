import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { decideApproval } from '@/core/security/approvals';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';

const decideSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const parsed = await parseJsonBody(req, decideSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const result = decideApproval(db, {
    approvalId: id,
    userId: auth.user.id,
    sessionId: auth.session.id,
    decision: parsed.data.decision,
  });

  if (!result.ok) {
    const statusMap: Record<string, number> = {
      NOT_FOUND: 404,
      SESSION_MISMATCH: 403,
      EXPIRED: 410,
      ALREADY_FINAL: 409,
    };
    return jsonError(result.message, result.code, statusMap[result.code] ?? 400);
  }

  return NextResponse.json({ approval: result.approval });
}
