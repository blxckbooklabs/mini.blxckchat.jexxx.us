'use client';

import { useEffect } from 'react';

/** Transparent shell sized by parent iframe; widget anchors bottom-right inside. */
export function MiniEmbedShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('mini-embed');
    return () => {
      document.documentElement.classList.remove('mini-embed');
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-visible bg-transparent">
      {children}
    </div>
  );
}