import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { TOOL_REGISTRY } from '@/core/tools/registry';
import { jsonError, parseJsonBody } from '@/lib/http';
import { AutomationService } from '@/modules/automations/service';

const createAutomationSchema = z.object({
  name: z.string().trim().min(1).max(160),
  triggerType: z.enum(['manual', 'schedule', 'task_overdue', 'birthday', 'calendar_conflict']),
  conditionSummary: z.string().trim().min(1).max(500),
  actionTool: z.string().trim().min(1).max(100),
  actionArgs: z.record(z.string(), z.unknown()).optional(),
  requiresApproval: z.boolean().optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const availableTools = Array.from(TOOL_REGISTRY.values())
    .filter((t) => t.riskTier !== 'blocked')
    .map((t) => ({ name: t.name, description: t.description, riskTier: t.riskTier }));

  return NextResponse.json({
    automations: new AutomationService(db, sqlite).listAutomations(auth.user.id),
    availableTools,
  });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createAutomationSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const automation = new AutomationService(db, sqlite).createAutomation(
      auth.user.id,
      parsed.data,
    );
    return NextResponse.json({ automation }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : 'Invalid automation rule',
      'BAD_REQUEST',
      400,
    );
  }
}
