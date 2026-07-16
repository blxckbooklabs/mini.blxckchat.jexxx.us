'use client';

import { useEffect } from 'react';
import type { EmbedPhase } from '../lib/embed-bridge';
import { postEmbedResize } from '../lib/embed-bridge';

/** Tell the parent page how large the iframe should be (closed bubble vs open panel). */
export function useEmbedResize(phase: EmbedPhase): void {
  useEffect(() => {
    postEmbedResize(phase);
  }, [phase]);

  useEffect(() => {
    const onResize = () => postEmbedResize(phase);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [phase]);
}