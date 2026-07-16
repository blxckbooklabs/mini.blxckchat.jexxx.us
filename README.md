# mini.blxckchat.jexxx.us

Standalone, reusable chat widget for the **JEXXXUS Ecosystem**.

## Purpose
This repository serves as a lightweight, clean, and styled mini-chat representation of **BLXCKCHAT**. It features a floating chat widget that can be embedded into other JEXXXUS web properties.

## Tech Stack
- **Framework**: Next.js 16 (Turbopack) & React 19
- **Animations**: Framer Motion
- **Authentication**: Clerk (Subdomain/TLD unified authentication)
- **Theme**: Class-based JEXXXUS Kingdom Theme with BroadcastChannel sync and cookie persistence (`jexxxus-theme`)
- **Aesthetics**: VHS/CRT filters, scanlines, star background, and shooting stars

## Setup & Local Development

### Environment Variables (Vercel → mini.blxckchat.jexxx.us)

**Clerk (required — both keys or middleware returns 500)**

Copy the **same production keys** from the `blxckchat.jexxx.us` Vercel project:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_…
CLERK_SECRET_KEY=sk_live_…
NEXT_PUBLIC_CLERK_IS_SATELLITE=true
NEXT_PUBLIC_CLERK_DOMAIN=mini.blxckchat.jexxx.us
NEXT_PUBLIC_CLERK_SIGN_IN_URL=https://blxckchat.jexxx.us/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=https://blxckchat.jexxx.us/sign-up
```

Also add `mini.blxckchat.jexxx.us` as a **satellite domain** in the Clerk Dashboard (Domains).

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
