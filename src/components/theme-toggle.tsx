"use client";

import { useKingdomTheme } from "@/components/kingdom-theme-provider";
import type { KingdomTheme } from "@/lib/kingdom-theme";
import { nextKingdomTheme } from "@/lib/kingdom-theme";

type IconProps = { className?: string };

function SunIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function MonitorIcon({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="14" x="2" y="3" rx="2" />
      <line x1="8" x2="16" y1="21" y2="21" />
      <line x1="12" x2="12" y1="17" y2="21" />
    </svg>
  );
}

const THEME_LABELS: Record<KingdomTheme, string> = {
  light: "Light mode",
  dark: "Dark mode",
  system: "System theme",
};

const THEME_ICONS: Record<KingdomTheme, typeof SunIcon> = {
  light: SunIcon,
  dark: MoonIcon,
  system: MonitorIcon,
};

/** Single-button light → dark → system cycle — TV parity, compact sticky header. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, cycleTheme } = useKingdomTheme();
  const Icon = THEME_ICONS[theme];
  const next = nextKingdomTheme(theme);
  const nextLabel = THEME_LABELS[next];

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted/80 text-foreground transition-all duration-300 hover:scale-105 hover:bg-muted active:scale-95 ${className}`}
      aria-label={`${THEME_LABELS[theme]}. Switch to ${nextLabel.toLowerCase()}.`}
      title={`${THEME_LABELS[theme]} — click for ${nextLabel.toLowerCase()}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}