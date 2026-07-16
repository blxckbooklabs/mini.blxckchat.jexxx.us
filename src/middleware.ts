import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Prevent MIDDLEWARE_INVOCATION_FAILED if keys are not yet loaded or missing
const isClerkConfigured = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

export default isClerkConfigured 
  ? clerkMiddleware() 
  : () => NextResponse.next();

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:css|js|gif|svg|png|jpg|jpeg|xml|json)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
};
