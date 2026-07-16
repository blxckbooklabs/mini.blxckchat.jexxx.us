/**
 * Canonical host-side helpers for BLXCKCHAT Mini iframe embeds.
 * Copy into each JEXXXUS property — keep in sync with embed-constants.ts.
 */

export const MINI_EMBED_ORIGIN = "https://mini.blxckchat.jexxx.us";
export const MINI_EMBED_URL = `${MINI_EMBED_ORIGIN}/embed`;
export const EMBED_MESSAGE_TYPE = "blxckchat-mini-embed";

export const CLOSED_SIZE = { width: 80, height: 80 } as const;
export const OPEN_SIZE_DESKTOP = { width: 480, height: 560 } as const;

export type EmbedSize = { width: number; height: number };
export type PanelState = "open" | "closed";
export type AuthMode = "sign-in" | "sign-up";

export type EmbedMessage = {
  type?: string;
  action?: string;
  state?: PanelState;
  mode?: AuthMode;
  width?: number;
  height?: number;
};

/** Tailwind anchor — safe areas + responsive inset (mobile / tablet / desktop). */
export const EMBED_ANCHOR_CLASS =
  "fixed z-[10050] overflow-hidden bg-transparent shadow-none " +
  "max-w-[calc(100vw-env(safe-area-inset-left,0px)-env(safe-area-inset-right,0px)-0.75rem)] " +
  "bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] " +
  "right-[max(0.75rem,env(safe-area-inset-right,0px))] " +
  "sm:bottom-5 sm:right-5 md:bottom-6 md:right-6";

export function isBubbleFootprint(size: EmbedSize): boolean {
  return (
    size.width <= CLOSED_SIZE.width + 8 &&
    size.height <= CLOSED_SIZE.height + 8
  );
}

export function shellRadiusClass(size: EmbedSize): string {
  return isBubbleFootprint(size) ? "rounded-full" : "rounded-xl sm:rounded-2xl";
}

/** Responsive open footprint — mobile near-fullscreen, tablet medium, desktop canonical. */
export function getResponsiveOpenSize(
  viewport?: { width: number; height: number },
): EmbedSize {
  if (!viewport) return { ...OPEN_SIZE_DESKTOP };

  const { width: vw, height: vh } = viewport;

  if (vw < 640) {
    const side = 12;
    const verticalReserve = 40;
    return {
      width: Math.max(280, vw - side * 2),
      height: Math.max(
        360,
        Math.min(vh - verticalReserve, Math.floor(vh * 0.9)),
      ),
    };
  }

  if (vw < 1024) {
    const side = 20;
    const topReserve = 48;
    return {
      width: Math.min(420, vw - side * 2),
      height: Math.min(540, vh - topReserve),
    };
  }

  const maxWidth = Math.max(CLOSED_SIZE.width, vw - 24);
  const maxHeight = Math.max(CLOSED_SIZE.height, vh - 48);
  return {
    width: Math.min(OPEN_SIZE_DESKTOP.width, maxWidth),
    height: Math.min(OPEN_SIZE_DESKTOP.height, maxHeight),
  };
}

export function clampOpenSize(): EmbedSize {
  if (typeof window === "undefined") return { ...OPEN_SIZE_DESKTOP };
  return getResponsiveOpenSize({
    width: window.innerWidth,
    height: window.innerHeight,
  });
}

export function parseResizeMessage(
  data: unknown,
): { state: PanelState; size: EmbedSize } | null {
  if (!data || typeof data !== "object") return null;
  const msg = data as EmbedMessage;
  if (msg.type !== EMBED_MESSAGE_TYPE || msg.action !== "resize") return null;

  const state: PanelState =
    msg.state === "open" || msg.state === "closed"
      ? msg.state
      : typeof msg.height === "number" && msg.height > 120
        ? "open"
        : "closed";

  return {
    state,
    size: state === "open" ? clampOpenSize() : { ...CLOSED_SIZE },
  };
}

export function hostAuthRedirect() {
  const href = typeof window !== "undefined" ? window.location.href : "/";
  return {
    redirectUrl: href,
    afterSignInUrl: href,
    afterSignUpUrl: href,
  };
}

/** Clerk modal options — works with @clerk/nextjs, @clerk/react, and @clerk/clerk-react. */
export function clerkEmbedModalOptions(): { fallbackRedirectUrl: string } {
  return {
    fallbackRedirectUrl:
      typeof window !== "undefined" ? window.location.href : "/",
  };
}