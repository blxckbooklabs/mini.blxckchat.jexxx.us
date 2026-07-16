import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
const secretKey = process.env.CLERK_SECRET_KEY?.trim();
const isSatellite = process.env.NEXT_PUBLIC_CLERK_IS_SATELLITE === "true";

/** Both keys required — publishable alone triggers clerkMiddleware() and crashes without secretKey. */
const isClerkConfigured = Boolean(publishableKey && secretKey);

function buildClerkMiddlewareOptions() {
  const base = { publishableKey: publishableKey!, secretKey: secretKey! };
  if (!isSatellite) return base;
  return {
    ...base,
    isSatellite: true as const,
    domain: process.env.NEXT_PUBLIC_CLERK_DOMAIN ?? "mini.blxckchat.jexxx.us",
    signInUrl:
      process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL ??
      "https://blxckchat.jexxx.us/sign-in",
    signUpUrl:
      process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL ??
      "https://blxckchat.jexxx.us/sign-up",
  };
}

export default isClerkConfigured
  ? clerkMiddleware(buildClerkMiddlewareOptions())
  : () => NextResponse.next();

export const config = {
  matcher: [
    // Skip Next.js internals and static assets
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // API routes
    "/(api|trpc)(.*)",
    // Clerk Frontend API proxy (satellite handshake)
    "/__clerk/(.*)",
  ],
};