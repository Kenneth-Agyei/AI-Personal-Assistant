import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { AutomationService } from '@/modules/automations/service';

const runSchema = z.object({
  mode: z.enum(['dry_run', 'live']).default('dry_run'),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, runSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await params;
  try {
    const result = await new AutomationService(db, sqlite).runAutomation(
      auth.user.id,
      auth.session.id,
      id,
      parsed.data.mode,
    );
    if (!result) return jsonError('Automation not found', 'NOT_FOUND', 404);
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Execution failed', 'BAD_REQUEST', 400);
  }
}
