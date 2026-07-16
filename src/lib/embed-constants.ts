/** w-96 (384px) + border/shadow pad */
export const MINI_EMBED_PANEL_WIDTH = 416;
/** h-[32rem] (512px) + shadow pad */
export const MINI_EMBED_PANEL_HEIGHT = 560;

/** Collapsed bubble footprint (unused when parent uses fixed open size) */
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