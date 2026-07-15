import {
  isRecentLocalThemeWrite,
  parseKingdomTheme,
  readKingdomTheme,
  writeKingdomTheme,
  type KingdomTheme,
} from './kingdom-theme';

export const KINGDOM_THEME_CLERK_METADATA_KEY = 'jexxxus_theme';

/** Poll Clerk profile while signed in — cross-device sync (desktop ↔ phone) */
export const KINGDOM_THEME_CLERK_POLL_MS = 1000;

export type ClerkThemeUser = {
  unsafeMetadata?: Record<string, unknown> | null;
  update: (params: { unsafeMetadata: Record<string, unknown> }) => Promise<unknown>;
  reload?: () => Promise<unknown>;
};

export function readThemeFromClerkUnsafeMetadata(
  metadata: Record<string, unknown> | null | undefined,
): KingdomTheme | null {
  if (!metadata) return null;
  return parseKingdomTheme(String(metadata[KINGDOM_THEME_CLERK_METADATA_KEY] ?? ''));
}

export async function persistThemeToClerkUser(
  user: ClerkThemeUser,
  theme: KingdomTheme,
): Promise<void> {
  const existing = readThemeFromClerkUnsafeMetadata(user.unsafeMetadata);
  if (existing === theme) return;

  await user.update({
    unsafeMetadata: {
      ...(user.unsafeMetadata ?? {}),
      [KINGDOM_THEME_CLERK_METADATA_KEY]: theme,
    },
  });
}

export function applyClerkThemeToKingdom(metadata: Record<string, unknown> | null | undefined): boolean {
  return syncClerkThemeToKingdom(metadata);
}

/** Apply Clerk metadata when it differs from the local kingdom cookie (remote device change). */
export function syncClerkThemeToKingdom(
  metadata: Record<string, unknown> | null | undefined,
): boolean {
  if (isRecentLocalThemeWrite()) return false;

  const fromClerk = readThemeFromClerkUnsafeMetadata(metadata);
  if (!fromClerk) return false;
  if (readKingdomTheme() === fromClerk) return false;

  writeKingdomTheme(fromClerk, { origin: 'sync' });
  return true;
}