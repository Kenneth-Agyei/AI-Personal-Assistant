import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { AutomationService } from '@/modules/automations/service';

const toggleSchema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, toggleSchema);
  if (!parsed.ok) return parsed.response;

  const { id } = await params;
  const updated = new AutomationService(db, sqlite).toggleAutomation(
    id,
    auth.user.id,
    parsed.data.enabled,
  );
  if (!updated) return jsonError('Automation not found', 'NOT_FOUND', 404);
  return NextResponse.json({ updated: true });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const { id } = await params;
  const deleted = new AutomationService(db, sqlite).deleteAutomation(id, auth.user.id);
  if (!deleted) return jsonError('Automation not found', 'NOT_FOUND', 404);
  return NextResponse.json({ deleted: true });
}
