/** Panel width: w-96 = 384px */
export const MINI_EMBED_PANEL_WIDTH_PX = 384;
/** Panel height: h-[32rem] = 512px */
export const MINI_EMBED_PANEL_HEIGHT_PX = 512;

/** Extra room on the left for shadow, border, and host-page edge inset */
export const MINI_EMBED_FRAME_PAD_X = 96;
/** Room above the panel for shadow */
export const MINI_EMBED_FRAME_PAD_Y = 48;

export const MINI_EMBED_OPEN_SIZE = {
  width: MINI_EMBED_PANEL_WIDTH_PX + MINI_EMBED_FRAME_PAD_X,
  height: MINI_EMBED_PANEL_HEIGHT_PX + MINI_EMBED_FRAME_PAD_Y,
} as const;

/** Bubble (p-4 circle + icon) + shadow */
export const MINI_EMBED_CLOSED_SIZE = {
  width: 80,
  height: 80,
} as const;

/** Host iframe anchor — matches parent tailwind bottom-6 right-6 */
export const MINI_EMBED_HOST_INSET_PX = 24;

/** Origins allowed to host the Mini iframe (must match next.config frame-ancestors). */
export const MINI_EMBED_PARENT_ORIGINS = [
  'https://jexxx.us',
  'https://www.jexxx.us',
  'https://blxckbook.jexxx.us',
  'https://dxsh.blxckbook.jexxx.us',
  'https://nxt.jexxx.us',
  'https://dxsh.nxt.jexxx.us',
  'https://music.jexxx.us',
  'https://docs.jexxx.us',
  'https://law.jexxx.us',
  'https://veil.jexxx.us',
  'https://tv.jexxx.us',
  'https://shop.jexxx.us',
  'https://play.jexxx.us',
  'https://console.jexxx.us',
  'https://links.jexxx.us',
  'https://bible.jexxx.us',
  'https://onlylink.vip',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
] as const;