# mini.blxckchat.jexxx.us

Standalone, reusable chat widget for the **JEXXXUS Ecosystem**.

## Purpose
This repository serves as a lightweight, clean, and styled mini-chat representation of **BLXCKCHAT**. It features a floating chat widget that can be embedded into other JEXXXUS web properties via `https://mini.blxckchat.jexxx.us/embed` (responsive mobile / tablet / desktop).

### Empire hosts (as-built)

`jexxx.us`, `blxckbook.jexxx.us`, `dxsh.blxckbook.jexxx.us`, `nxt.jexxx.us`, `dxsh.nxt.jexxx.us`, `music.jexxx.us`, `docs.jexxx.us`, `law.jexxx.us`, `veil.jexxx.us`, `tv.jexxx.us`, `console.jexxx.us`, `links.jexxx.us`, `bible.jexxx.us`

Host integration templates: `templates/host-embed/` (copy `blxckchat-mini-embed-host.ts` + `BlxckchatMiniEmbed.*.tsx`). Vault docs: `jexxx.us-obsidian/BLXCKCHAT/08-mini/Embed Replication Guide.md`.

## Tech Stack
- **Framework**: Next.js 16 (Turbopack) & React 19
- **Animations**: Framer Motion
- **Authentication**: Clerk (Subdomain/TLD unified authentication)
- **Theme**: Class-based JEXXXUS Kingdom Theme with BroadcastChannel sync and cookie persistence (`jexxxus-theme`)
- **Aesthetics**: VHS/CRT filters, scanlines, star background, and shooting stars

## Setup & Local Development

### Environment Variables (Vercel → mini.blxckchat.jexxx.us)

**Clerk (required — no satellite / Pro plan needed)**

Use the **same Clerk application keys** as `blxckchat.jexxx.us`. Mini hosts its own `/sign-in` and `/sign-up` pages (separate session cookie on `mini.blxckchat.jexxx.us`, same user account). Do **not** enable satellite mode.

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_…
CLERK_SECRET_KEY=sk_live_…
```

In the Clerk Dashboard → **Paths** (or Redirect URLs), allow:

- `https://mini.blxckchat.jexxx.us`
- `https://mini.blxckchat.jexxx.us/sign-in`
- `https://mini.blxckchat.jexxx.us/sign-up`

Remove from Vercel if present: `NEXT_PUBLIC_CLERK_IS_SATELLITE`, `NEXT_PUBLIC_CLERK_DOMAIN`, and any `NEXT_PUBLIC_CLERK_SIGN_IN_URL` pointing at blxckchat (sign-in stays on Mini).

Mini intentionally has **no** `middleware.ts` (same pattern as `blxckchat.jexxx.us`). Auth is client-side + Bearer JWT to BLXCKCHAT APIs.

**Supabase (recommended — local conversation cache + RLS)**

Copy from `blxckchat.jexxx.us` (same JEXXXUS Supabase project):

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ…
```

Mini does **not** need `SUPABASE_SERVICE_ROLE_KEY` — chat completions and project sync run via BLXCKCHAT APIs (`/api/mini/*`, `/api/projects`, `/api/chats`). Supabase on Mini only backs up `agent_conversations` client-side with Clerk JWT + RLS.

**Optional**

```env
NEXT_PUBLIC_OPENAI_API_KEY=sk-…   # embeddings only
```

### Installation
```bash
pnpm install
```

### Development Server
```bash
pnpm run dev
```

### Build Production Bundle
```bash
pnpm run build
```

---
© JEXXXUS, LLC. Secure, private, encrypted memory networks.
