import { NextResponse } from 'next/server';
import {
  buildGroundedSystemPrompt,
  loadDivinityGrounding,
} from '@/services/DivinityGroundingService';
import { checkRateLimit, getClientIp, verifyRequestAuth } from '@/lib/server-auth';
import { VEIL_AUTHORS } from '@/utils/veil-authors';

export const runtime = 'nodejs';

const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60_000;

function findKnownDivinity(name: string, slug: string) {
  const normSlug = slug.trim().toLowerCase();
  const normName = name.trim().toLowerCase();
  return VEIL_AUTHORS.find(
    (a) => a.slug.toLowerCase() === normSlug && a.name.toLowerCase() === normName,
  );
}

/** Server-side canon + VEIL article index for a Divinity (avoids browser CORS to veil.jexxx.us). */
export async function GET(req: Request) {
  const auth = await verifyRequestAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rateKey = `divinity-context:${auth.userId}:${getClientIp(req)}`;
  if (!checkRateLimit(rateKey, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const name = searchParams.get('name')?.trim();
  const slug = searchParams.get('slug')?.trim();

  if (!name || !slug) {
    return NextResponse.json({ error: 'Missing name or slug' }, { status: 400 });
  }

  const known = findKnownDivinity(name, slug);
  if (!known) {
    return NextResponse.json({ error: 'Unknown divinity' }, { status: 400 });
  }

  try {
    const grounding = await loadDivinityGrounding(known.name, known.slug);
    const systemPrompt = buildGroundedSystemPrompt(known.name, known.slug, grounding);
    return NextResponse.json({ grounding, systemPrompt });
  } catch (e) {
    console.error('[divinity-context]', e);
    return NextResponse.json({ error: 'Failed to load divinity context' }, { status: 500 });
  }
}