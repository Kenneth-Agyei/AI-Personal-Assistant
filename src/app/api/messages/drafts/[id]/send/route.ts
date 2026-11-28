import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { executeToolThroughGateway } from '@/core/tools/gateway';
import { TOOL_REGISTRY } from '@/core/tools/registry';
import { jsonError, parseJsonBody } from '@/lib/http';

const sendRequestSchema = z.object({
  approvalId: z.string().trim().min(1).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, sendRequestSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await params;
  const contract = TOOL_REGISTRY.get('message_send_draft');
  if (!contract) {
    return jsonError('Send tool is unavailable', 'INTERNAL_ERROR', 500);
  }

  const gwResult = await executeToolThroughGateway(
    { db, sqlite, userId: auth.user.id, sessionId: auth.session.id },
    contract,
    { draftId: id },
    { approvalId: parsed.data.approvalId },
  );

  if (gwResult.ok) {
    return NextResponse.json({ sent: true, draft: gwResult.data, auditId: gwResult.auditId });
  }
  if (gwResult.status === 'approval_required') {
    return NextResponse.json(
      { status: 'approval_required', approval: gwResult.approval },
      { status: 202 },
    );
  }
  return jsonError(gwResult.message, gwResult.code, gwResult.status === 'denied' ? 403 : 400);
}
