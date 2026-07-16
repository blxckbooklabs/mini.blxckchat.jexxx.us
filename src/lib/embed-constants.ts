/** Panel width: w-96 = 384px */
export const MINI_EMBED_PANEL_WIDTH_PX = 384;
/** Panel height: h-[32rem] = 512px */
export const MINI_EMBED_PANEL_HEIGHT_PX = 512;

/** Shadow/border breathing room around the panel */
export const MINI_EMBED_FRAME_PAD = 48;

export const MINI_EMBED_OPEN_SIZE = {
  width: MINI_EMBED_PANEL_WIDTH_PX + MINI_EMBED_FRAME_PAD,
  height: MINI_EMBED_PANEL_HEIGHT_PX + MINI_EMBED_FRAME_PAD,
} as const;

/** Bubble (p-4 circle + icon) + shadow */
export const MINI_EMBED_CLOSED_SIZE = {
  width: 80,
  height: 80,
} as const;