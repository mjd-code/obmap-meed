/**
 * Declarative Workspace Mode Contracts (`Wave 2C · v0.2.3`, `ADR-0024` & `docs/2-specs/workspace-modes.md`).
 *
 * Priority order: `1. Freeform` -> `2. Atlas` -> `3. Studio` -> `4. Study`.
 * Drives real runtime behavior in `WorkspaceOrchestrator`, `EditorOrchestrator`,
 * `EditorPropertiesPanel`, and `GraphNodePanel` without mutating `.md` note files.
 */

import { parseFrontmatter, splitDocument } from "@/domains/editor/shared/utils/frontmatterField";
import type {
  CanvasLayoutKind,
  DeepExplorerViewKind,
  GraphSolverKind,
  PresentationLens,
  ReorganizeBy,
  WorkspaceModeId,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

export type CanonicalWorkspaceMode = "freeform" | "atlas" | "studio" | "study";

export interface WorkspaceModeContract {
  id: CanonicalWorkspaceMode;
  priorityOrder: 1 | 2 | 3 | 4;
  label: string;
  tagline: string;
  defaultSurface: "document" | "canvas" | "studio-focus" | "study-dual";
  defaultCanvasLayout: CanvasLayoutKind;
  defaultSolver: GraphSolverKind;
  defaultExplorerView: DeepExplorerViewKind;
  defaultGroupBy: ReorganizeBy;
  defaultPublicFormat: PresentationLens;
  defaultLeftDock: "files" | "vcs";
  defaultRightDock: "backlinks" | "outline" | "settings";
  yamlPolicy: "none" | "soft_recommended" | "editorial_checklist" | "curriculum";
  recommendedYamlKeys: readonly string[];
  suppressYamlWarnings: boolean;
  showAtlasClaimInspector: boolean;
  showOrphanHint: boolean;
  showStudioFocusAndChecklist: boolean;
}

export const WORKSPACE_MODE_CONTRACTS: Record<CanonicalWorkspaceMode, WorkspaceModeContract> = {
  freeform: {
    id: "freeform",
    priorityOrder: 1,
    label: "Freeform",
    tagline: "PKM bebas tanpa warning YAML atau gate prasyarat; Document + quick Free-Force Canvas.",
    defaultSurface: "document",
    defaultCanvasLayout: "free-force",
    defaultSolver: "mindmap",
    defaultExplorerView: "cards",
    defaultGroupBy: "tags",
    defaultPublicFormat: "atlas",
    defaultLeftDock: "files",
    defaultRightDock: "backlinks",
    yamlPolicy: "none",
    recommendedYamlKeys: [],
    suppressYamlWarnings: true,
    showAtlasClaimInspector: false,
    showOrphanHint: false,
    showStudioFocusAndChecklist: false,
  },
  atlas: {
    id: "atlas",
    priorityOrder: 2,
    label: "Atlas",
    tagline: "Riset & sintesis Canvas-first dengan Claim/Evidence Inspector & non-blocking orphan hints.",
    defaultSurface: "canvas",
    defaultCanvasLayout: "deterministic",
    defaultSolver: "argument-map",
    defaultExplorerView: "cards",
    defaultGroupBy: "backlinks",
    defaultPublicFormat: "atlas",
    defaultLeftDock: "files",
    defaultRightDock: "backlinks",
    yamlPolicy: "soft_recommended",
    recommendedYamlKeys: ["claim_type", "epistemic_status", "sources"],
    suppressYamlWarnings: false,
    showAtlasClaimInspector: true,
    showOrphanHint: true,
    showStudioFocusAndChecklist: false,
  },
  studio: {
    id: "studio",
    priorityOrder: 3,
    label: "Studio",
    tagline: "Penulisan panjang Document-first: Focus Editor, Chapters outline, Live Reader Preview & Pre-Publish Checklist.",
    defaultSurface: "studio-focus",
    defaultCanvasLayout: "deterministic",
    defaultSolver: "timeline",
    defaultExplorerView: "table",
    defaultGroupBy: "properties",
    defaultPublicFormat: "publication",
    defaultLeftDock: "files",
    defaultRightDock: "outline",
    yamlPolicy: "editorial_checklist",
    recommendedYamlKeys: ["status", "epistemic_status", "summary", "author", "license"],
    suppressYamlWarnings: false,
    showAtlasClaimInspector: false,
    showOrphanHint: false,
    showStudioFocusAndChecklist: true,
  },
  study: {
    id: "study",
    priorityOrder: 4,
    label: "Study",
    tagline: "Dual View kurikulum & evaluasi terpandu (Author View vs Learner View).",
    defaultSurface: "study-dual",
    defaultCanvasLayout: "deterministic",
    defaultSolver: "skill-tree",
    defaultExplorerView: "tree",
    defaultGroupBy: "hierarchy",
    defaultPublicFormat: "course",
    defaultLeftDock: "files",
    defaultRightDock: "outline",
    yamlPolicy: "curriculum",
    recommendedYamlKeys: ["academy_level", "lms_status", "prerequisites", "epistemic_status"],
    suppressYamlWarnings: false,
    showAtlasClaimInspector: false,
    showOrphanHint: false,
    showStudioFocusAndChecklist: false,
  },
};

export function toCanonicalWorkspaceMode(mode?: WorkspaceModeId | string): CanonicalWorkspaceMode {
  if (mode === "atlas") return "atlas";
  if (mode === "studio") return "studio";
  if (mode === "study" || mode === "academy") return "study";
  return "freeform";
}

export function getWorkspaceModeContract(mode?: WorkspaceModeId | string): WorkspaceModeContract {
  return WORKSPACE_MODE_CONTRACTS[toCanonicalWorkspaceMode(mode)];
}

export interface StudioChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface NoteModeInspection {
  mode: CanonicalWorkspaceMode;
  contract: WorkspaceModeContract;
  claimType: string;
  epistemicStatus: string;
  sourceTier: "primary" | "practitioner" | "secondary" | "";
  editorialStatus: string;
  sourcesCount: number;
  outgoingWikilinks: string[];
  backlinksCount: number;
  isOrphan: boolean;
  chapters: Array<{ level: number; text: string; line: number }>;
  studioChecklist: StudioChecklistItem[];
  studioReadyCount: number;
}

function extractNoteWikilinks(markdown: string): string[] {
  const out = new Set<string>();
  const matches = markdown.match(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g);
  if (matches) {
    for (const token of matches) {
      const target = token.slice(2, -2).split("|")[0]?.split("#")[0]?.trim();
      if (target) out.add(target);
    }
  }
  return Array.from(out);
}

function extractHeadingChapters(body: string): Array<{ level: number; text: string; line: number }> {
  const lines = body.split(/\r?\n/);
  const chapters: Array<{ level: number; text: string; line: number }> = [];
  lines.forEach((raw, idx) => {
    const match = raw.match(/^(#{1,3})\s+(.+)$/);
    if (match) {
      chapters.push({
        level: match[1].length,
        text: match[2].trim(),
        line: idx + 1,
      });
    }
  });
  return chapters;
}

/** Pure inspection of a note's Markdown content against the active `WorkspaceModeContract`. */
export function inspectNoteForWorkspaceMode(params: {
  mode?: WorkspaceModeId | string;
  content: string;
  backlinksCount?: number;
}): NoteModeInspection {
  const contract = getWorkspaceModeContract(params.mode);
  const parsed = parseFrontmatter(params.content || "");
  const { body } = splitDocument(params.content || "");
  const propMap = new Map(parsed.properties.map((p) => [p.key.toLowerCase(), p.value]));

  const claimType = String(propMap.get("claim_type") || "unclassified").trim();
  const epistemicStatus = String(propMap.get("epistemic_status") || "seedling").trim();
  const rawSourceTier = String(propMap.get("source_tier") || "").trim().toLowerCase();
  const sourceTier =
    rawSourceTier === "primary" || rawSourceTier === "practitioner" || rawSourceTier === "secondary"
      ? rawSourceTier
      : "";
  const editorialStatus = String(
    propMap.get("editorial_status") || propMap.get("status") || "draft",
  ).trim();
  const license = String(propMap.get("license") || "").trim();
  const author = String(propMap.get("author") || "").trim();
  const summary = String(propMap.get("summary") || "").trim();

  const rawSources = propMap.get("sources");
  const outgoingWikilinks = extractNoteWikilinks(body);
  const footnoteMatches = body.match(/\[\^[^\]]+\]/g) ?? [];
  const sourcesCount = Array.isArray(rawSources)
    ? rawSources.length
    : typeof rawSources === "string" && rawSources.trim()
      ? 1
      : outgoingWikilinks.length + Math.floor(footnoteMatches.length / 2);

  const backlinksCount = params.backlinksCount ?? 0;
  const isOrphan = outgoingWikilinks.length === 0 && backlinksCount === 0;
  const chapters = extractHeadingChapters(body);

  const studioChecklist: StudioChecklistItem[] = [
    {
      id: "editorial-status",
      label: "Status Editorial",
      passed: Boolean(propMap.get("status") || propMap.get("editorial_status")),
      detail: `status: ${editorialStatus}`,
    },
    {
      id: "chapters",
      label: "Struktur Bab / Heading",
      passed: chapters.length > 0,
      detail: `${chapters.length} heading`,
    },
    {
      id: "summary-or-lead",
      label: "Ringkasan / Abstrak",
      passed: Boolean(summary) || body.trim().length >= 40,
      detail: summary ? "YAML summary terisi" : `${body.trim().length} karakter`,
    },
    {
      id: "license-author",
      label: "Atribusi & Lisensi Publikasi",
      passed: Boolean(license || author),
      detail: license || author || "belum diatur",
    },
  ];

  const studioReadyCount = studioChecklist.filter((item) => item.passed).length;

  return {
    mode: contract.id,
    contract,
    claimType,
    epistemicStatus,
    sourceTier,
    editorialStatus,
    sourcesCount,
    outgoingWikilinks,
    backlinksCount,
    isOrphan,
    chapters,
    studioChecklist,
    studioReadyCount,
  };
}
