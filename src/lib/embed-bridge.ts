export const EMBED_MESSAGE_TYPE = 'blxckchat-mini-embed' as const;

/** Parent origins allowed to host the Mini iframe (must match next.config frame-ancestors). */
export const EMBED_PARENT_ORIGINS = [
  'https://jexxx.us',
  'https://www.jexxx.us',
  'https://blxckbook.jexxx.us',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
] as const;

export type EmbedResizeMessage = {
  type: typeof EMBED_MESSAGE_TYPE;
  action: 'resize';
  width: number;
  height: number;
};

function resolveParentOrigin(): string {
  try {
    if (document.referrer) {
      const origin = new URL(document.referrer).origin;
      if ((EMBED_PARENT_ORIGINS as readonly string[]).includes(origin)) {
        return origin;
      }
    }
  } catch {
    // ignore
  }
  return '*';
}

export function postEmbedDimensions(width: number, height: number): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  const message: EmbedResizeMessage = {
    type: EMBED_MESSAGE_TYPE,
    action: 'resize',
    width,
    height,
  };
  window.parent.postMessage(message, resolveParentOrigin());
}

export function isEmbedResizeMessage(data: unknown): data is EmbedResizeMessage {
  if (!data || typeof data !== 'object') return false;
  const msg = data as EmbedResizeMessage;
  return (
    msg.type === EMBED_MESSAGE_TYPE &&
    msg.action === 'resize' &&
    typeof msg.width === 'number' &&
    typeof msg.height === 'number'
  );
}