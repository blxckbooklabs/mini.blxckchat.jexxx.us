'use client';

import { useEffect } from 'react';
import {
  MINI_EMBED_CLOSED_SIZE,
  MINI_EMBED_OPEN_SIZE,
} from '../lib/embed-constants';
import { postEmbedDimensions } from '../lib/embed-bridge';

/**
 * Tell the parent host explicit open/closed iframe dimensions.
 * Avoids ResizeObserver + Framer Motion scale races that clip the panel header.
 */
export function useEmbedSizeReporter(isEmbed: boolean, isOpen: boolean): void {
  useEffect(() => {
    if (!isEmbed || typeof window === 'undefined' || window.parent === window) return;

    const size = isOpen ? MINI_EMBED_OPEN_SIZE : MINI_EMBED_CLOSED_SIZE;

    const report = () => {
      postEmbedDimensions(size.width, size.height);
    };

    report();
    const afterMotion = window.setTimeout(report, 320);
    return () => window.clearTimeout(afterMotion);
  }, [isEmbed, isOpen]);
}