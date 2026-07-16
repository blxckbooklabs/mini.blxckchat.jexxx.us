'use client';

import { useEffect } from 'react';

/** Transparent shell clipped by the host page's rounded iframe wrapper. */
export function MiniEmbedShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('mini-embed');
    return () => {
      document.documentElement.classList.remove('mini-embed');
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent [border-radius:inherit]">
      {children}
    </div>
  );
}