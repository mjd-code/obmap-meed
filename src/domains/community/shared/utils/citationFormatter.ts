import { buildPublicUrl, slugifyPublicSegment } from "@/global/utils/publicUrl";
import { normalizePublicHandle } from "@/global/utils/reservedSlugs";

export type CitationFormatId = "sidra" | "apa" | "mla" | "chicago" | "bibtex";

export interface CitationFormatterInput {
  authorName: string;
  authorHandle: string;
  title: string;
  vaultSlug: string;
  vaultTitle?: string;
  noteSlug?: string;
  versionNumber?: number | null;
  license?: string;
  updatedAt?: string | null;
  origin?: string;
}

export interface CitationBundle {
  canonicalPath: string;
  fullUrl: string;
  wikilink: string;
  citeKey: string;
  year: string;
  formats: Record<CitationFormatId, string>;
}

function resolveYear(updatedAt?: string | null): string {
  if (updatedAt) {
    const d = new Date(updatedAt);
    if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 2020) {
      return String(d.getFullYear());
    }
    const yearMatch = updatedAt.match(/\b(20\d{2})\b/);
    if (yearMatch) return yearMatch[1];
  }
  return String(new Date().getFullYear());
}

/**
 * Formats a Sidra Published Work or Vault Note into 5 citation standards:
 * Sidra Wikilink, APA, MLA, Chicago, and BibTeX, pinned to `?v=N` when versioned.
 */
export function buildCitationBundle(input: CitationFormatterInput): CitationBundle {
  const cleanHandle = normalizePublicHandle(input.authorHandle) || "author";
  const cleanVaultSlug = slugifyPublicSegment(input.vaultSlug || input.vaultTitle || "vault") || "vault";
  const cleanNoteSlug = slugifyPublicSegment(input.noteSlug || input.title || cleanVaultSlug) || cleanVaultSlug;
  const hasVersion =
    typeof input.versionNumber === "number" &&
    Number.isFinite(input.versionNumber) &&
    input.versionNumber >= 1;
  const versionNum = hasVersion ? Math.floor(input.versionNumber!) : null;

  const canonicalPath = buildPublicUrl(cleanHandle, cleanVaultSlug, cleanNoteSlug, versionNum);
  const origin =
    input.origin ??
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://sidra.app");
  const fullUrl = `${origin.replace(/\/+$/, "")}${canonicalPath}`;

  const wikilink = `[[@${cleanHandle}/${cleanVaultSlug}/${cleanNoteSlug}]]`;
  const year = resolveYear(input.updatedAt);
  const author = (input.authorName || `@${cleanHandle}`).trim();
  const title = (input.title || "Untitled Work").trim();
  const vaultTitle = (input.vaultTitle || title).trim();
  const license = (input.license || "CC BY-SA 4.0").trim();
  const versionSuffix = versionNum ? ` (v${versionNum})` : "";
  const citeKeyAuthor = cleanHandle.replace(/[^a-z0-9]/g, "") || "sidra";
  const citeKeyTitle = cleanNoteSlug.split("-").slice(0, 2).join("") || "work";
  const citeKey = `${citeKeyAuthor}${year}${citeKeyTitle}${versionNum ? `v${versionNum}` : ""}`;

  const sidra = versionNum ? `${wikilink} (v${versionNum}) · ${canonicalPath}` : wikilink;
  const apa = `${author} (${year}). ${title}${versionSuffix}. ${vaultTitle}. ${license}. ${fullUrl}`;
  const mla = `${author}. "${title}." ${vaultTitle}${versionNum ? `, version ${versionNum}` : ""}, ${year}, ${fullUrl}.`;
  const chicago = `${author}. ${year}. "${title}." ${vaultTitle}${versionNum ? ` (v${versionNum})` : ""}. ${fullUrl}.`;
  const bibtexLines = [
    `@misc{${citeKey},`,
    `  author = {${author}},`,
    `  title = {{${title}}},`,
    `  year = {${year}},`,
    ...(versionNum ? [`  version = {${versionNum}},`] : []),
    `  howpublished = {${vaultTitle} (${license})},`,
    `  url = {${fullUrl}}`,
    `}`,
  ];

  return {
    canonicalPath,
    fullUrl,
    wikilink,
    citeKey,
    year,
    formats: {
      sidra,
      apa,
      mla,
      chicago,
      bibtex: bibtexLines.join("\n"),
    },
  };
}
