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

export function postEmbedDimensions(width: number, height: number): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  const message: EmbedResizeMessage = {
    type: EMBED_MESSAGE_TYPE,
    action: 'resize',
    width,
    height,
  };
  // Always '*' — www vs apex parent origins silently drop targeted postMessages.
  window.parent.postMessage(message, '*');
}