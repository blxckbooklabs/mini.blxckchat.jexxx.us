'use client';

import { type RefObject, useEffect } from 'react';
import { postEmbedDimensions } from '../lib/embed-bridge';

const SHADOW_PAD = 12;

/**
 * Measure the widget anchor and tell the parent host how large the iframe should be.
 */
export function useEmbedSizeReporter(
  anchorRef: RefObject<HTMLElement | null>,
  deps: readonly unknown[],
): void {
  useEffect(() => {
    if (typeof window === 'undefined' || window.parent === window) return;

    const el = anchorRef.current;
    if (!el) return;

    const report = () => {
      requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const width = Math.ceil(rect.width) + SHADOW_PAD;
        const height = Math.ceil(rect.height) + SHADOW_PAD;
        if (width > 0 && height > 0) {
          postEmbedDimensions(width, height);
        }
      });
    };

    report();
    const ro = new ResizeObserver(() => report());
    ro.observe(el);
    window.addEventListener('resize', report);
    const afterMotion = window.setTimeout(report, 320);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', report);
      window.clearTimeout(afterMotion);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remeasure when panel opens/closes
  }, deps);
}