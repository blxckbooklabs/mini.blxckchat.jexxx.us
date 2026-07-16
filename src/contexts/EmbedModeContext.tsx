'use client';

import { createContext, useContext } from 'react';

const EmbedModeContext = createContext(false);

export function EmbedModeProvider({ children }: { children: React.ReactNode }) {
  return (
    <EmbedModeContext.Provider value={true}>{children}</EmbedModeContext.Provider>
  );
}

export function useEmbedMode(): boolean {
  return useContext(EmbedModeContext);
}