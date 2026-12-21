import { verifyToken } from "@clerk/nextjs/server";

const MAX_RATE_LIMIT_BUCKETS = 5_000;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function extractCookieToken(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(/(?:^|;\s*)__session=([^;]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * Verifies a Clerk JWT from the Authorization Bearer header (or __session cookie).
 * Works without Next.js middleware (mini.blxckchat.jexxx.us intentionally has no middleware.ts).
 * Fails closed when CLERK_SECRET_KEY is missing or token verification fails.
 */
export async function verifyRequestAuth(
  req: Request,
): Promise<{ userId: string } | null> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) return null;

  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const token = bearerToken || extractCookieToken(req.headers.get("cookie"));
  if (!token) return null;

  try {
    const payload = await verifyToken(token, { secretKey });
    if (typeof payload.sub === "string" && payload.sub.length > 0) {
      return { userId: payload.sub };
    }
    return null;
  } catch {
    return null;
  }
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Bounded in-memory fixed-window rate limiter.
 * shortcut: in-memory limiter is per-instance; sufficient for single-route abuse throttling without adding external Redis state.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const existing = rateLimitBuckets.get(key);

  if (!existing || now >= existing.resetAt) {
    if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      for (const [k, v] of rateLimitBuckets) {
        if (now >= v.resetAt) rateLimitBuckets.delete(k);
      }
      if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
        const oldestKey = rateLimitBuckets.keys().next().value;
        if (oldestKey !== undefined) rateLimitBuckets.delete(oldestKey);
      }
    }
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (existing.count >= limit) {
    return false;
  }
  existing.count += 1;
  return true;
}
