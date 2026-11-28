import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatabase } from '@/db';
import { getAuthContext } from '@/core/security/session';
import { jsonError, parseJsonBody } from '@/lib/http';
import { MissionService } from '@/modules/missions/service';

const createMissionSchema = z.object({
  title: z.string().trim().min(1).max(200),
  outcome: z.string().trim().min(1).max(2000),
  targetDate: z.number().int().nullable().optional(),
});

export async function GET(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  return NextResponse.json({ missions: new MissionService(db).listMissions(auth.user.id) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const { db } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) return jsonError('Unauthorized', 'UNAUTHORIZED', 401);

  const parsed = await parseJsonBody(req, createMissionSchema);
  if (!parsed.ok) return parsed.response;

  const mission = new MissionService(db).createMission(auth.user.id, parsed.data);
  return NextResponse.json({ mission }, { status: 201 });
}
