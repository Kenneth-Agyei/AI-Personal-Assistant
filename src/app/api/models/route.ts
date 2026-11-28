import { NextResponse } from 'next/server';
import { AVAILABLE_MODELS } from '@/core/ai/models';

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ models: AVAILABLE_MODELS });
}
