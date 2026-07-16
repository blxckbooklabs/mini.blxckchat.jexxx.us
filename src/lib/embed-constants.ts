/** w-96 (384px) + shadow/border pad */
export const MINI_EMBED_PANEL_WIDTH = 400;
/** h-[32rem] (512px) + shadow pad */
export const MINI_EMBED_PANEL_HEIGHT = 528;

/** Collapsed bubble (p-4 circle + w-6 icon) + pad */
export const MINI_EMBED_BUBBLE_WIDTH = 72;
export const MINI_EMBED_BUBBLE_HEIGHT = 72;

export const MINI_EMBED_OPEN_SIZE = {
  width: MINI_EMBED_PANEL_WIDTH,
  height: MINI_EMBED_PANEL_HEIGHT,
} as const;

export const MINI_EMBED_CLOSED_SIZE = {
  width: MINI_EMBED_BUBBLE_WIDTH,
  height: MINI_EMBED_BUBBLE_HEIGHT,
} as const;