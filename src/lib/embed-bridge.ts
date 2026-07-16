export const EMBED_MESSAGE_TYPE = 'blxckchat-mini-embed' as const;

export type EmbedPanelState = 'open' | 'closed';

export type EmbedResizeMessage = {
  type: typeof EMBED_MESSAGE_TYPE;
  action: 'resize';
  state: EmbedPanelState;
  width: number;
  height: number;
};

export function postEmbedDimensions(
  state: EmbedPanelState,
  width: number,
  height: number,
): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  const message: EmbedResizeMessage = {
    type: EMBED_MESSAGE_TYPE,
    action: 'resize',
    state,
    width,
    height,
  };
  window.parent.postMessage(message, '*');
}

export function isEmbedResizeMessage(data: unknown): data is EmbedResizeMessage {
  if (!data || typeof data !== 'object') return false;
  const msg = data as EmbedResizeMessage;
  return (
    msg.type === EMBED_MESSAGE_TYPE &&
    msg.action === 'resize' &&
    (msg.state === 'open' || msg.state === 'closed') &&
    typeof msg.width === 'number' &&
    typeof msg.height === 'number'
  );
}