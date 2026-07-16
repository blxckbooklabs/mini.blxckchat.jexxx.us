"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  nextKingdomTheme,
  readKingdomTheme,
  subscribeKingdomTheme,
  writeKingdomTheme,
  type KingdomTheme,
} from "@/lib/kingdom-theme";
import { applyResolvedTheme } from "@/lib/theme-transition";

type ResolvedTheme = "light" | "dark";

type KingdomThemeContextValue = {
  theme: KingdomTheme;
  resolvedTheme: ResolvedTheme;
  isDark: boolean;
  setTheme: (theme: KingdomTheme) => void;
  cycleTheme: () => void;
};

const resolveTheme = (theme: KingdomTheme): ResolvedTheme => {
  if (theme === "light" || theme === "dark") return theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

const KingdomThemeContext = createContext<KingdomThemeContextValue | null>(null);

export function KingdomThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<KingdomTheme>(() => readKingdomTheme());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    typeof window === "undefined" ? "dark" : resolveTheme(readKingdomTheme()),
  );
  const hasAppliedTheme = useRef(false);

  const apply = useCallback((nextTheme: KingdomTheme) => {
    const resolved = resolveTheme(nextTheme);
    const animate = hasAppliedTheme.current;
    hasAppliedTheme.current = true;
    applyResolvedTheme(document.documentElement, resolved, { animate });
    setResolvedTheme(resolved);
  }, []);

  const setTheme = useCallback((next: KingdomTheme) => {
    writeKingdomTheme(next);
    setThemeState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setTheme(nextKingdomTheme(theme));
  }, [theme, setTheme]);

  const syncTheme = useCallback((next: KingdomTheme) => {
    setThemeState((current) => (current === next ? current : next));
  }, []);

  useEffect(() => {
    apply(theme);
  }, [theme, apply]);

  useEffect(() => {
    if (theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme, apply]);

  useEffect(() => {
    syncTheme(readKingdomTheme());
    return subscribeKingdomTheme(syncTheme);
  }, [syncTheme]);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      isDark: resolvedTheme === "dark",
      setTheme,
      cycleTheme,
    }),
    [theme, resolvedTheme, setTheme, cycleTheme],
  );

  return <KingdomThemeContext.Provider value={value}>{children}</KingdomThemeContext.Provider>;
}

export function useKingdomTheme() {
  const context = useContext(KingdomThemeContext);
  if (!context) {
    throw new Error("useKingdomTheme must be used within KingdomThemeProvider");
  }
  return context;
}