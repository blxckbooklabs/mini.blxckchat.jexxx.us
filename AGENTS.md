<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# DOX framework - mini.blxckchat.jexxx.us

## 1. Purpose

Standalone, embeddable floating chat widget for the JEXXXUS ecosystem. Renders the `EnhancedChatbotWidget` as both a standalone page and an iframe embed for host sites (`jexxx.us`, `blxckbook.jexxx.us`).

## 2. Ownership

Owned by the JEXXXUS Ecosystem team (Supreme Authority).

## 3. Local Contracts

- **Session**: Clerk auth on `mini.blxckchat.jexxx.us` (same app as `blxckchat.jexxx.us`, separate cookie domain). Clerk JWT sent as Bearer token to `blxckchat.jexxx.us/api/mini/agent`.
- **Vault CRUD**: All BLXCKBOOK/NXT queries and mutations go through the Kingdom Agent backend (`blxckchat.jexxx.us/api/mini/agent`), not client-side Supabase.
- **Divinity Grounding** (`src/services/DivinityGroundingService.ts`): Persona-specific system prompt includes CRUD instructions — `account_query` for vault reads, `add_contact`/`update_contact`/`delete_contact`/`add_journal_entry`/`manage_contact_event`/`manage_playlist`/`generate_call_summary` for writes.
- **Client Supabase** (`src/lib/supabase.ts`): Dual-schema clients (`supabase`→api schema, `supabaseNxt`→public schema) matching CLI's `createEcosystemClient()`. Used for local conversation persistence; vault queries go through the API.
- **Embed Contract**: postMessage `{ type: 'blxckchat-mini-embed', action: 'resize'|'auth', ... }` — see Obsidian `08-mini/Embed Replication Guide.md`.
- **Scroll persistence**: `EnhancedChatbotWidget` saves per-conversation `scrollTop` across bubble collapse/expand (panel unmounts via AnimatePresence).

## 4. Work Guidance

- Refer to root `AGENTS.md` for brand spelling rules.
- After changing Divinity grounding or session logic, update `jexxx.us-obsidian/BLXCKCHAT/08-mini/Account CRUD Access.md`.
- Auto-Git policy applies: push all touched repos after session.
