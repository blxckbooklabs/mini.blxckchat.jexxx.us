export const MANUAL_PROJECT_TITLE = 'New Project';

export function normalizeDivinityProjectTitle(title: string): string {
  return title.trim().toLowerCase();
}

export function isManualProjectTitle(title: string): boolean {
  return normalizeDivinityProjectTitle(title) === normalizeDivinityProjectTitle(MANUAL_PROJECT_TITLE);
}

type TitledProject = { id: string; title: string; created_at?: string };

export function pickCanonicalDivinityProject<T extends TitledProject>(
  projects: T[],
  divinityTitle: string,
): T | undefined {
  const normalized = normalizeDivinityProjectTitle(divinityTitle);
  const matches = projects.filter(
    (p) => normalizeDivinityProjectTitle(p.title) === normalized,
  );
  if (matches.length === 0) return undefined;
  if (matches.length === 1) return matches[0];
  return [...matches].sort((a, b) => {
    const ca = new Date(a.created_at ?? 0).getTime();
    const cb = new Date(b.created_at ?? 0).getTime();
    return ca - cb;
  })[0];
}