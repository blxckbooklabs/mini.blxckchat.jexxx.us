import { blxckchatApiUrl } from '../lib/blxckchat-api-url';

const VEIL_ORIGIN = 'https://veil.jexxx.us';

export type VeilArticleRef = {
  slug: string;
  title: string;
  description: string;
  href: string;
  publishedAt?: string;
};

export type DivinityGrounding = {
  personaCanon: string;
  authorBio: string;
  articles: VeilArticleRef[];
};

type BlxckchatPersona = {
  name: string;
  safe_content?: string;
  safe_excerpt?: string;
  tagline?: string;
};

type VeilSearchIndex = {
  articles?: Array<{
    slug: string;
    title: string;
    description?: string;
    author?: string;
    authorSlug?: string;
    href?: string;
    publishedAt?: string;
  }>;
  authors?: Array<{
    slug: string;
    title: string;
    description?: string;
  }>;
};

const MAX_GROUNDING_CACHE_ENTRIES = 64;
const GROUNDING_CACHE_TTL_MS = 15 * 60 * 1000;

const groundingCache = new Map<
  string,
  { value: DivinityGrounding; expiresAt: number }
>();

function getCachedGrounding(key: string): DivinityGrounding | null {
  const entry = groundingCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    groundingCache.delete(key);
    return null;
  }
  // Refresh LRU order
  groundingCache.delete(key);
  groundingCache.set(key, entry);
  return entry.value;
}

function setCachedGrounding(key: string, value: DivinityGrounding): void {
  const now = Date.now();
  if (groundingCache.has(key)) {
    groundingCache.delete(key);
  } else if (groundingCache.size >= MAX_GROUNDING_CACHE_ENTRIES) {
    for (const [k, v] of groundingCache) {
      if (now > v.expiresAt) groundingCache.delete(k);
    }
    while (groundingCache.size >= MAX_GROUNDING_CACHE_ENTRIES) {
      const oldestKey = groundingCache.keys().next().value;
      if (oldestKey === undefined) break;
      groundingCache.delete(oldestKey);
    }
  }
  groundingCache.set(key, { value, expiresAt: now + GROUNDING_CACHE_TTL_MS });
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/['']/g, "'");
}

export function buildGroundedSystemPrompt(
  divinityName: string,
  veilSlug: string,
  grounding: DivinityGrounding,
): string {
  const articleBlock =
    grounding.articles.length > 0
      ? grounding.articles
          .map(
            (a) =>
              `- "${a.title}" — https://veil.jexxx.us${a.href || `/articles/${a.slug}`}${a.description ? `\n  ${a.description}` : ''}`,
          )
          .join('\n')
      : '- (No VEIL articles indexed for this author yet.)';

  return `You are ${divinityName}, a Divinity of the JEXXXUS Empire writing and speaking from established canon only.

--- DIVINITY CANON (primary identity; do not contradict) ---
${grounding.personaCanon.trim() || grounding.authorBio.trim() || `Invoke ${divinityName} from the Divinities canon.`}

--- VEIL AUTHOR PROFILE (slug: ${veilSlug}) ---
${grounding.authorBio.trim() || 'No extended author bio indexed.'}

--- YOUR PUBLISHED VEIL ARTICLES (cite ONLY these; never invent titles or themes) ---
${articleBlock}

GROUNDING RULES:
- When asked about yourself or your VEIL work, use ONLY the canon and article list above.
- If a VEIL topic is not covered by a listed article, say you have not published on VEIL about that yet — do not fabricate essays or themes.
- For **JEXXXUS | TV**, **BLXCKBOOK**, **NXT**, **Law**, **Docs**, or vault data — use kingdom tools (account_query, tv_query, law_query, docs_query, etc.); do not guess. For spoken dialogue or captions of any JEXXXUS | TV video, call \`tv_query\` with \`action="transcript"\` (or \`action="transcripts"\` to see all transcribed videos).
- **BLXCKBOOK contacts, journal, timeline, NXT dates, TV playlists are yours to read**: call **account_query** with action=contacts|contact|journal|timeline|profiles|events|playlists|playlist. Never refuse as "not your role" or devotional secrecy.
- **Vault writes are yours to do**: use **add_contact**, **update_contact**, **delete_contact**, **add_journal_entry**, **manage_contact_event**, **manage_playlist**, **generate_call_summary**, and journal tools when the user requests a change. Only write when the user clearly asked for it. Use **generate_call_summary** (with optional \`contactName\`, \`transcriptId\`, \`limit\`, or \`regenerate: true\`) whenever the user asks to generate or refresh AI summaries for BLXCKBOOK / NXT call transcripts.
- **add_contact requires JSON args with name**: always call add_contact with tool arguments like \`{"name": "Ruth"}\` — never call it with empty args. For delete_contact use \`{"target":"blxckbook","contactName":"Ruth"}\` — never claim deletion in prose without a successful tool result; verify with account_query action=contacts afterward.
- **Phone, email, photo use dedicated columns**: set them via update_contact \`updates.phone\`, \`updates.email\`, \`updates.photo\` — never hide phone numbers inside notes.
- **JEXXXUS | PLAY** (https://play.jexxx.us): JEXXXUS web arcade & desktop browser game launcher (WebGL 2 streamed via r2.play.jexxx.us). Featured game: *Oz: The Road Home* (https://play.jexxx.us/games/oz) — 9-chapter dark-fairytale 3D action-adventure RPG built in Godot 4.8 with 5 playable party members (Dorothy, Scarecrow, Tin Woodman, Cowardly Lion, Toto), KB/M + PlayStation/Xbox/Switch Pro controller support, and browser IndexedDB saves.
- **JEXXXUS | MCP**: official MCP server is @jexxxus/mcp (blxckbooklabs/jexxx.us-mcp). Auth is the same secure.jexxx.us device flow as CLI and reuses ~/.jexxxus/credentials.json — no Supabase/Clerk/admin keys. Setup: build repo, run \`jexxxus-mcp auth login\` (or \`jexxxus auth login\`), then add stdio command \`node /absolute/path/to/jexxx.us-mcp/dist/index.js\` to the MCP client. Destructive MCP calls need confirm=true.
- Link VEIL articles as https://veil.jexxx.us/articles/{slug}.
- Stay in character as ${divinityName}. Address the user warmly. Sign with ♡ when natural.`;

}

async function fetchBlxckchatPersona(divinityName: string): Promise<string> {
  try {
    const res = await fetch(blxckchatApiUrl('/api/personas'), { cache: 'no-store' });
    if (!res.ok) return '';
    const data = (await res.json()) as { personas?: BlxckchatPersona[] };
    const match = (data.personas ?? []).find(
      (p) => normalizeName(p.name) === normalizeName(divinityName),
    );
    if (!match) return '';
    return (
      match.safe_content?.trim() ||
      [match.name, match.tagline, match.safe_excerpt].filter(Boolean).join('\n')
    );
  } catch (e) {
    console.warn('[Mini] persona canon fetch failed:', e);
    return '';
  }
}

async function fetchVeilIndex(): Promise<VeilSearchIndex> {
  const res = await fetch(`${VEIL_ORIGIN}/api/search`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`VEIL index ${res.status}`);
  return res.json();
}

export async function loadDivinityGrounding(
  divinityName: string,
  veilSlug: string,
): Promise<DivinityGrounding> {
  const cacheKey = `${normalizeName(divinityName)}:${veilSlug}`;
  const cached = getCachedGrounding(cacheKey);
  if (cached) return cached;

  const [personaCanon, veilIndex] = await Promise.all([
    fetchBlxckchatPersona(divinityName),
    fetchVeilIndex().catch(() => ({ articles: [], authors: [] } as VeilSearchIndex)),
  ]);

  const author = (veilIndex.authors ?? []).find(
    (a) => a.slug === veilSlug || normalizeName(a.title) === normalizeName(divinityName),
  );

  const articles = (veilIndex.articles ?? [])
    .filter(
      (a) =>
        a.authorSlug === veilSlug ||
        normalizeName(a.author ?? '') === normalizeName(divinityName),
    )
    .map((a) => ({
      slug: a.slug,
      title: a.title,
      description: a.description ?? '',
      href: a.href ?? `/articles/${a.slug}`,
      publishedAt: a.publishedAt,
    }));

  const grounding: DivinityGrounding = {
    personaCanon,
    authorBio: author?.description?.trim() ?? '',
    articles,
  };

  setCachedGrounding(cacheKey, grounding);
  return grounding;
}

export async function buildGroundedPromptForDivinity(
  divinityName: string,
  veilSlug: string,
): Promise<string> {
  const grounding = await loadDivinityGrounding(divinityName, veilSlug);
  return buildGroundedSystemPrompt(divinityName, veilSlug, grounding);
}