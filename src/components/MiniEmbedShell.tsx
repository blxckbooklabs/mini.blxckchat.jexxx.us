'use client';

import { useEffect } from 'react';

/** Transparent iframe shell — widget uses the same fixed layout as the standalone Mini site. */
export function MiniEmbedShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('mini-embed');
    return () => {
      document.documentElement.classList.remove('mini-embed');
    };
  }, []);

  return (
    <div className="mini-embed-root pointer-events-none fixed inset-0 h-full w-full overflow-hidden">
      <div className="mini-embed-interactive pointer-events-auto h-full w-full">
        {children}
      </div>
    </div>
  );
}