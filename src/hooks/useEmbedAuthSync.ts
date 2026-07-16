'use client';

import { useEffect } from 'react';
import { EMBED_MESSAGE_TYPE } from '../lib/embed-bridge';
import { MINI_EMBED_PARENT_ORIGINS } from '../lib/embed-constants';

/** Reload embed doc when host reports Clerk sign-in (pick up session). */
export function useEmbedAuthSync(isEmbed: boolean): void {
  useEffect(() => {
    if (!isEmbed || typeof window === 'undefined' || window.parent === window) return;

    const onMessage = (event: MessageEvent) => {
      if (!(MINI_EMBED_PARENT_ORIGINS as readonly string[]).includes(event.origin)) return;
      const data = event.data as { type?: string; action?: string };
      if (data?.type !== EMBED_MESSAGE_TYPE || data?.action !== 'auth-sync') return;
      window.location.reload();
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isEmbed]);
}