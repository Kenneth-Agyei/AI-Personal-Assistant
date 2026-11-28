import { NextResponse } from 'next/server';
import { getDatabase } from '@/db';

export async function GET(): Promise<NextResponse> {
  const { sqlite } = getDatabase();
  const journalMode = sqlite.pragma('journal_mode', { simple: true }) as string;

  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version ?? '0.2.0',
    storage: {
      engine: 'sqlite',
      journalMode,
    },
  });
}
