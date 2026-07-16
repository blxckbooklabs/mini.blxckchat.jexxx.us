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

### Environment Variables
Create a `.env.local` file in the root of the directory:
```env
# Must match blxckchat.jexxx.us production Clerk app (pk_live_… / sk_live_…)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
# Satellite mode (required for mini.blxckchat.jexxx.us cross-domain auth)
NEXT_PUBLIC_CLERK_IS_SATELLITE=true
NEXT_PUBLIC_CLERK_SIGN_IN_URL=https://blxckchat.jexxx.us/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=https://blxckchat.jexxx.us/sign-up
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
