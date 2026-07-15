export const THEME_TRANSITION_MS = 400;

export type ResolvedTheme = 'light' | 'dark';

let transitionTimer: ReturnType<typeof setTimeout> | null = null;

export function enableThemeTransition(root: HTMLElement = document.documentElement): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  root.classList.add('theme-transition');

  if (transitionTimer) clearTimeout(transitionTimer);
  transitionTimer = setTimeout(() => {
    root.classList.remove('theme-transition');
    transitionTimer = null;
  }, THEME_TRANSITION_MS + 50);
}

export function applyResolvedTheme(
  root: HTMLElement,
  resolved: ResolvedTheme,
  options?: { animate?: boolean },
): void {
  if (options?.animate) {
    enableThemeTransition(root);
  }

  root.classList.remove('light', 'dark');
  root.classList.add(resolved);
  root.style.colorScheme = resolved;
}