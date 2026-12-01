import { buildPublicUrl } from "@/global/utils/publicUrl";
import { normalizePublicHandle } from "@/global/utils/reservedSlugs";

export interface StruggleLogEntry {
  heading?: string;
  obstacle: string;
  resolution?: string;
  source: "section" | "frontmatter";
}

export interface CurriculumLineageInfo {
  sourceWorkId: string;
  sourceTitle: string;
  sourceHandle: string | null;
  sourceUrl: string | null;
}

export interface LineageWorkRef {
  id: string;
  publishedWorkId?: string;
  title: string;
  authorHandle: string;
  vaultSlug: string;
  leadNoteSlug?: string;
  versionNumber?: number;
  curriculumSourceWorkId?: string | null;
  curriculumSourceTitle?: string | null;
  curriculumSourceHandle?: string | null;
  curriculumSourceUrl?: string | null;
}

const STRUGGLE_HEADING_RE =
  /^#{1,4}\s+(?:struggle\s*log|process\s*(?:&|and)\s*struggles?|catatan\s*proses(?:\s*(?:&|dan)\s*hambatan)?|hambatan\s*(?:&|dan)?\s*pembelajaran)\s*$/i;

function parseObstacleAndResolution(rawLine: string): { obstacle: string; resolution?: string } | null {
  const cleaned = rawLine
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
    .replace(/^\[[ xX]\]\s+/, "")
    .trim();
  if (!cleaned) return null;

  const arrowParts = cleaned.split(/\s*(?:->|=>|→)\s*/);
  if (arrowParts.length >= 2 && arrowParts[0].trim() && arrowParts[1].trim()) {
    return {
      obstacle: arrowParts[0].trim(),
      resolution: arrowParts.slice(1).join(" → ").trim(),
    };
  }
  return { obstacle: cleaned };
}

function parseExplicitStruggleItems(raw: unknown): StruggleLogEntry[] {
  if (!raw) return [];
  if (typeof raw === "string" && raw.trim()) {
    const parsed = parseObstacleAndResolution(raw);
    return parsed ? [{ ...parsed, source: "frontmatter" }] : [];
  }
  if (!Array.isArray(raw)) return [];

  const out: StruggleLogEntry[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const parsed = parseObstacleAndResolution(item);
      if (parsed) out.push({ ...parsed, source: "frontmatter" });
    } else if (item && typeof item === "object") {
      const rec = item as Record<string, unknown>;
      const obstacle = typeof rec.obstacle === "string" ? rec.obstacle.trim() : "";
      const resolution = typeof rec.resolution === "string" ? rec.resolution.trim() : undefined;
      if (obstacle) {
        out.push({
          heading: typeof rec.heading === "string" ? rec.heading.trim() : undefined,
          obstacle,
          resolution,
          source: "frontmatter",
        });
      }
    }
  }
  return out;
}

/**
 * Extracts genuine `Struggle Log` notes from explicit payload/frontmatter fields or
 * Markdown sections (`## Struggle Log`, `## Catatan Proses`). Returns `[]` if absent.
 */
export function extractStruggleLog(
  markdown?: string | null,
  yamlFrontmatter?: Record<string, unknown>,
  payloadStruggleLog?: unknown,
): StruggleLogEntry[] {
  const results: StruggleLogEntry[] = [];
  const seenObstacles = new Set<string>();

  const pushUnique = (entry: StruggleLogEntry) => {
    const key = entry.obstacle.toLowerCase();
    if (!key || seenObstacles.has(key)) return;
    seenObstacles.add(key);
    results.push(entry);
  };

  for (const item of parseExplicitStruggleItems(payloadStruggleLog)) {
    pushUnique(item);
  }
  for (const item of parseExplicitStruggleItems(yamlFrontmatter?.struggle_log)) {
    pushUnique(item);
  }

  if (markdown?.trim()) {
    const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/, "");
    const lines = body.split(/\r?\n/);
    let insideSection = false;
    let activeHeading: string | undefined;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        if (STRUGGLE_HEADING_RE.test(trimmed)) {
          insideSection = true;
          activeHeading = headingMatch[2].trim();
        } else {
          insideSection = false;
        }
        continue;
      }

      if (!insideSection || !trimmed) continue;
      if (/^(?:[-*+]|\d+[.)])\s+/.test(trimmed)) {
        const parsed = parseObstacleAndResolution(trimmed);
        if (parsed) {
          pushUnique({ heading: activeHeading, ...parsed, source: "section" });
        }
      }
    }
  }

  return results;
}

/**
 * Resolves honest Proof-of-Work lineage linking a `Published Work` back to its origin
 * curriculum (`curriculum_source_work_id`), returning `null` if unlinked.
 */
export function resolveCurriculumLineage(
  work: LineageWorkRef,
  catalogByWorkId: ReadonlyMap<string, LineageWorkRef>,
): CurriculumLineageInfo | null {
  const sourceId = work.curriculumSourceWorkId?.trim();
  if (!sourceId) return null;

  const matched = catalogByWorkId.get(sourceId);
  const sourceTitle =
    work.curriculumSourceTitle?.trim() ||
    matched?.title ||
    `Curriculum ${sourceId.slice(0, 8)}`;

  const rawHandle = work.curriculumSourceHandle?.trim() || matched?.authorHandle || null;
  const normalizedHandle = rawHandle ? normalizePublicHandle(rawHandle) : null;
  const sourceHandle = normalizedHandle ? `@${normalizedHandle}` : null;

  const sourceUrl =
    work.curriculumSourceUrl?.trim() ||
    (matched && normalizedHandle
      ? buildPublicUrl(
          normalizedHandle,
          matched.vaultSlug || matched.title,
          matched.leadNoteSlug || undefined,
          matched.versionNumber ?? null,
        )
      : null);

  return {
    sourceWorkId: sourceId,
    sourceTitle,
    sourceHandle,
    sourceUrl,
  };
}
