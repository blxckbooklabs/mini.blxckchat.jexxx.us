'use client';

import { useEffect } from 'react';

/** Transparent full-viewport shell — widget keeps standalone fixed bottom-6/right-6 layout. */
export function MiniEmbedShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('mini-embed');
    return () => {
      document.documentElement.classList.remove('mini-embed');
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 h-full w-full overflow-hidden">
      {children}
    </div>
  );
}