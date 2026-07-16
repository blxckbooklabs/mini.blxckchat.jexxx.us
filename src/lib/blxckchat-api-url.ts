/** BLXCKCHAT origin — trailing slashes required (blxckchat next.config trailingSlash: true). */
const BLXCKCHAT_ORIGIN = 'https://blxckchat.jexxx.us';

/** Build a BLXCKCHAT API URL with trailing slash so CORS preflight is not 308-redirected. */
export function blxckchatApiUrl(path: string): string {
  const [pathname, query] = path.split('?');
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const withSlash = normalized.endsWith('/') ? normalized : `${normalized}/`;
  const base = `${BLXCKCHAT_ORIGIN}${withSlash}`;
  return query ? `${base}?${query}` : base;
}

export const BLXCKCHAT_ORIGIN_URL = BLXCKCHAT_ORIGIN;