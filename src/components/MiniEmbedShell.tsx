'use client';

import { useEffect } from 'react';

/** Transparent iframe shell — clicks pass through except on the widget. */
export function MiniEmbedShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('mini-embed');
    document.body.style.background = 'transparent';
    return () => {
      document.documentElement.classList.remove('mini-embed');
      document.body.style.background = '';
    };
  }, []);

  return (
    <div className="mini-embed-root pointer-events-none absolute bottom-0 right-0 overflow-visible">
      <div className="mini-embed-interactive pointer-events-auto">{children}</div>
    </div>
  );
}