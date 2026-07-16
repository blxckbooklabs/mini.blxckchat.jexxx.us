export type KingdomTheme = 'light' | 'dark' | 'system';

export const KINGDOM_THEME_COOKIE = 'jexxxus-theme';
export const KINGDOM_THEME_STORAGE_KEY = 'jexxxus-theme';
export const KINGDOM_THEME_CHANGE_EVENT = 'jexxxus:themechange';
export const KINGDOM_THEME_BROADCAST_CHANNEL = 'jexxxus-theme';

/** Ignore remote Clerk/cookie overwrites briefly after a user toggle */
export const LOCAL_THEME_WRITE_GRACE_MS = 3000;

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
/** Cross-subdomain sync poll — ~150ms feels real-time across open tabs */
const SYNC_POLL_MS = 150;

const LEGACY_STORAGE_KEYS = [
  'law-theme',
  'docs-theme',
  'blxckbook-dxsh-theme',
  'tv-theme',
  'xdmin-theme',
  'theme-storage',
] as const;

const listeners = new Set<(theme: KingdomTheme) => void>();
let broadcastChannel: BroadcastChannel | null = null;
let lastLocalThemeWriteAt = 0;

export type WriteKingdomThemeOptions = {
  /** `local` = user toggle; `sync` = remote tab/device — does not extend grace window */
  origin?: 'local' | 'sync';
};

export function isJexxxusDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'jexxx.us' || host.endsWith('.jexxx.us');
}

export function isRecentLocalThemeWrite(graceMs = LOCAL_THEME_WRITE_GRACE_MS): boolean {
  if (lastLocalThemeWriteAt === 0) return false;
  return Date.now() - lastLocalThemeWriteAt < graceMs;
}

function cookieDomain(): string | undefined {
  return isJexxxusDomain() ? '.jexxx.us' : undefined;
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function setCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'path=/',
    `max-age=${COOKIE_MAX_AGE_SECONDS}`,
    'SameSite=Lax',
  ];
  const domain = cookieDomain();
  if (domain) parts.push(`domain=${domain}`);
  document.cookie = parts.join('; ');
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel(KINGDOM_THEME_BROADCAST_CHANNEL);
    broadcastChannel.onmessage = (event: MessageEvent) => {
      const theme = parseKingdomTheme(String(event.data));
      if (theme) notifyKingdomThemeListeners(theme);
    };
  }
  return broadcastChannel;
}

function notifyKingdomThemeListeners(theme: KingdomTheme): void {
  for (const listener of listeners) {
    listener(theme);
  }
}

export function parseKingdomTheme(value: string | null | undefined): KingdomTheme | null {
  if (value === 'light' || value === 'dark' || value === 'system') return value;
  return null;
}

export const KINGDOM_THEME_CYCLE: KingdomTheme[] = ['light', 'dark', 'system'];

export function nextKingdomTheme(current: KingdomTheme): KingdomTheme {
  const index = KINGDOM_THEME_CYCLE.indexOf(current);
  return KINGDOM_THEME_CYCLE[(index + 1) % KINGDOM_THEME_CYCLE.length];
}

function readLegacyTheme(): KingdomTheme | null {
  if (typeof window === 'undefined') return null;

  for (const key of LEGACY_STORAGE_KEYS) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;

    const direct = parseKingdomTheme(raw);
    if (direct) return direct;

    try {
      const parsed = JSON.parse(raw) as { state?: { theme?: string } };
      const fromZustand = parseKingdomTheme(parsed?.state?.theme);
      if (fromZustand) return fromZustand;
    } catch {
      // not JSON — ignore
    }
  }

  return null;
}

export function readKingdomTheme(): KingdomTheme {
  if (typeof window === 'undefined') return 'system';

  const fromCookie = parseKingdomTheme(getCookie(KINGDOM_THEME_COOKIE));
  if (fromCookie) return fromCookie;

  const fromUnified = parseKingdomTheme(localStorage.getItem(KINGDOM_THEME_STORAGE_KEY));
  if (fromUnified) return fromUnified;

  const legacy = readLegacyTheme();
  if (legacy) {
    writeKingdomTheme(legacy, { origin: 'sync' });
    return legacy;
  }

  return 'system';
}

export function writeKingdomTheme(theme: KingdomTheme, options?: WriteKingdomThemeOptions): void {
  if (typeof window === 'undefined') return;

  if (options?.origin !== 'sync') {
    lastLocalThemeWriteAt = Date.now();
  }

  localStorage.setItem(KINGDOM_THEME_STORAGE_KEY, theme);
  setCookie(KINGDOM_THEME_COOKIE, theme);
  getBroadcastChannel()?.postMessage(theme);
  window.dispatchEvent(new CustomEvent<KingdomTheme>(KINGDOM_THEME_CHANGE_EVENT, { detail: theme }));
  notifyKingdomThemeListeners(theme);
}

export function subscribeKingdomTheme(onChange: (theme: KingdomTheme) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  listeners.add(onChange);
  let last = readKingdomTheme();

  const applyIfChanged = (next: KingdomTheme) => {
    if (next !== last) {
      last = next;
      onChange(next);
    }
  };

  const checkCookie = () => {
    applyIfChanged(readKingdomTheme());
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== KINGDOM_THEME_STORAGE_KEY) return;
    const next = parseKingdomTheme(event.newValue) ?? readKingdomTheme();
    applyIfChanged(next);
  };

  const onCustom = (event: Event) => {
    const detail = (event as CustomEvent<KingdomTheme>).detail;
    const next = parseKingdomTheme(detail) ?? readKingdomTheme();
    applyIfChanged(next);
  };

  const onFocus = () => checkCookie();
  const onVisibility = () => {
    if (document.visibilityState === 'visible') checkCookie();
  };
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) checkCookie();
  };
  const onOnline = () => checkCookie();

  window.addEventListener('storage', onStorage);
  window.addEventListener(KINGDOM_THEME_CHANGE_EVENT, onCustom as EventListener);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisibility);

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === 'visible') checkCookie();
  }, SYNC_POLL_MS);

  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(KINGDOM_THEME_CHANGE_EVENT, onCustom as EventListener);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onVisibility);
    window.clearInterval(intervalId);
  };
}

/** Adapter for next-themes `storage` prop */
export const kingdomThemeStorage = {
  getItem: (_key: string): string | null => readKingdomTheme(),
  setItem: (_key: string, value: string): void => {
    const parsed = parseKingdomTheme(value);
    if (parsed) writeKingdomTheme(parsed);
  },
  removeItem: (_key: string): void => {
    writeKingdomTheme('system');
  },
};