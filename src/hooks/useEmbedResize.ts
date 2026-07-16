'use client';

import { useEffect, useLayoutEffect } from 'react';
import {
  MINI_EMBED_CLOSED_SIZE,
  MINI_EMBED_OPEN_SIZE,
} from '../lib/embed-constants';
import { postEmbedDimensions } from '../lib/embed-bridge';

const CLOSE_ANIMATION_MS = 280;

/**
 * Expand the parent iframe before the panel opens; shrink after close animation ends.
 */
/** Expand host iframe before paint when opening. */
export function useEmbedSizeReporter(isEmbed: boolean, isOpen: boolean): void {
  useLayoutEffect(() => {
    if (!isEmbed || typeof window === 'undefined' || window.parent === window) return;

    if (isOpen) {
      postEmbedDimensions(
        'open',
        MINI_EMBED_OPEN_SIZE.width,
        MINI_EMBED_OPEN_SIZE.height,
      );
    }
  }, [isEmbed, isOpen]);

  useEffect(() => {
    if (!isEmbed || typeof window === 'undefined' || window.parent === window) return;
    if (isOpen) return undefined;

    const shrink = () => {
      postEmbedDimensions(
        'closed',
        MINI_EMBED_CLOSED_SIZE.width,
        MINI_EMBED_CLOSED_SIZE.height,
      );
    };

    const afterClose = window.setTimeout(shrink, CLOSE_ANIMATION_MS);
    return () => window.clearTimeout(afterClose);
  }, [isEmbed, isOpen]);

  // Initial closed footprint once the embed document is ready.
  useEffect(() => {
    if (!isEmbed || typeof window === 'undefined' || window.parent === window) return;
    postEmbedDimensions(
      'closed',
      MINI_EMBED_CLOSED_SIZE.width,
      MINI_EMBED_CLOSED_SIZE.height,
    );
  }, [isEmbed]);
}