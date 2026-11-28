import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { AGENT_DIRECTORY, AgentOrchestratorService } from '@/modules/agents/service';

const runAgentSchema = z.object({
  agentKey: z.string().trim().min(1).max(60),
  goal: z.string().trim().min(1).max(500),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({
    agents: AGENT_DIRECTORY,
    runs: new AgentOrchestratorService(db, sqlite).listRuns(auth.user.id),
  });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, runAgentSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const run = new AgentOrchestratorService(db, sqlite).runAgent(
      auth.user.id,
      auth.session.id,
      parsed.data.agentKey,
      parsed.data.goal,
    );
    return NextResponse.json({ run }, { status: 201 });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : 'Unknown agent', 'BAD_REQUEST', 400);
  }
}
