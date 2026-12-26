export const EMBED_MESSAGE_TYPE = 'blxckchat-mini-embed' as const;
export const MINI_PREFILL_MESSAGE_TYPE = 'JEXXXUS_MINI_PREFILL' as const;

export type EmbedPanelState = 'open' | 'closed';

export type EmbedAuthMode = 'sign-in' | 'sign-up';

export type EmbedResizeMessage = {
  type: typeof EMBED_MESSAGE_TYPE;
  action: 'resize';
  state: EmbedPanelState;
  width: number;
  height: number;
};

export type EmbedAuthMessage = {
  type: typeof EMBED_MESSAGE_TYPE;
  action: 'auth';
  mode: EmbedAuthMode;
};

export type EmbedDragMessage = {
  type: typeof EMBED_MESSAGE_TYPE;
  action: 'drag';
  dx: number;
  dy: number;
};

export type EmbedAuthSyncMessage = {
  type: typeof EMBED_MESSAGE_TYPE;
  action: 'auth-sync';
};

export type EmbedPrefillMessage = {
  type: typeof MINI_PREFILL_MESSAGE_TYPE;
  prompt: string;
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

export function postEmbedAuthRequest(mode: EmbedAuthMode = 'sign-in'): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  const message: EmbedAuthMessage = { type: EMBED_MESSAGE_TYPE, action: 'auth', mode };
  window.parent.postMessage(message, '*');
}

export function postEmbedDrag(dx: number, dy: number): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  const message: EmbedDragMessage = { type: EMBED_MESSAGE_TYPE, action: 'drag', dx, dy };
  window.parent.postMessage(message, '*');
}

export function isEmbedAuthMessage(data: unknown): data is EmbedAuthMessage {
  if (!data || typeof data !== 'object') return false;
  const msg = data as EmbedAuthMessage;
  return (
    msg.type === EMBED_MESSAGE_TYPE &&
    msg.action === 'auth' &&
    (msg.mode === 'sign-in' || msg.mode === 'sign-up')
  );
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

export function isEmbedPrefillMessage(data: unknown): data is EmbedPrefillMessage {
  if (!data || typeof data !== 'object') return false;
  const msg = data as EmbedPrefillMessage;
  return msg.type === MINI_PREFILL_MESSAGE_TYPE && typeof msg.prompt === 'string';
}