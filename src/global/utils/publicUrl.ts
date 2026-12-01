/**
 * Canonical public URL & slug helpers (`/:username`, `/:username/:vaultSlug/:noteSlug`).
 * Placed in `src/global/utils/` so community, dashboard, settings, and collaboration
 * build consistent URLs without cross-domain imports.
 */

import { normalizePublicHandle } from "@/global/utils/reservedSlugs";

export function slugifyPublicSegment(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildProfileUrl(username: string, withAtPrefix = false): string {
  const cleanUser = normalizePublicHandle(username);
  return `/${withAtPrefix ? "@" : ""}${cleanUser}`;
}

export function buildPublicUrl(
  username: string,
  vaultSlugOrName: string,
  noteSlug?: string,
  versionNumber?: number | null,
): string {
  const cleanUser = normalizePublicHandle(username);
  const cleanVault = slugifyPublicSegment(vaultSlugOrName);
  const cleanNote = noteSlug ? `/${slugifyPublicSegment(noteSlug)}` : "";
  const versionSuffix =
    typeof versionNumber === "number" && Number.isFinite(versionNumber) && versionNumber >= 1
      ? `?v=${Math.floor(versionNumber)}`
      : "";
  return `/${cleanUser}/${cleanVault}${cleanNote}${versionSuffix}`;
}
