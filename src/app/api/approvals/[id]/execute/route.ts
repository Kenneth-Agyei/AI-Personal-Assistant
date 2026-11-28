import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { executeApprovedTool } from '@/core/tools/registry';
import { jsonError, parseJsonBody } from '@/lib/http';

const executeSchema = z.object({
  args: z.record(z.string(), z.unknown()),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, executeSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await context.params;
  const result = await executeApprovedTool(
    { db, sqlite, userId: auth.user.id, sessionId: auth.session.id },
    id,
    parsed.data.args,
  );

  if (!result.ok) {
    const statusMap: Record<string, number> = {
      denied: 403,
      blocked: 403,
      validation_error: 400,
      failed: 500,
    };
    const code = 'code' in result ? result.code : 'APPROVAL_REQUIRED';
    const message = 'message' in result ? result.message : 'Approval required';
    return jsonError(message, code, statusMap[result.status] ?? 400);
  }

  return NextResponse.json(result);
}
