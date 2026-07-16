import { NextResponse } from 'next/server';
import {
  buildGroundedSystemPrompt,
  loadDivinityGrounding,
} from '@/services/DivinityGroundingService';

export const runtime = 'nodejs';

/** Server-side canon + VEIL article index for a Divinity (avoids browser CORS to veil.jexxx.us). */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = searchParams.get('name')?.trim();
  const slug = searchParams.get('slug')?.trim();

  if (!name || !slug) {
    return NextResponse.json({ error: 'Missing name or slug' }, { status: 400 });
  }

  try {
    const grounding = await loadDivinityGrounding(name, slug);
    const systemPrompt = buildGroundedSystemPrompt(name, slug, grounding);
    return NextResponse.json({ grounding, systemPrompt });
  } catch (e) {
    console.error('[divinity-context]', e);
    return NextResponse.json({ error: 'Failed to load divinity context' }, { status: 500 });
  }
}