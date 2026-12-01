import type { ForkMode } from "@/domains/auth/shared/api/policyEngine";
import { VcsDiffEngine, type MergeResult } from "@/domains/vcs/shared/utils/vcsDiffEngine";
import type { Node } from "@/global/types/graph.types";
import { parseFrontmatter } from "@/global/utils/frontmatter";

export interface UpstreamNoteSnapshot {
  id?: string;
  slug: string;
  title: string;
  content: string;
  tags?: string[];
  type?: "file" | "folder";
  parentId?: string | null;
  parentSlug?: string | null;
  depth?: number;
}

export interface ForkUpstreamLineage {
  forkedVaultId: string;
  sourceWorkId?: string | null;
  sourceVaultId?: string | null;
  sourceSlug: string;
  sourceTitle: string;
  sourceAuthorHandle: string;
  forkMode: ForkMode;
  upstreamVersionNumber: number;
  selectedNoteSlugs?: string[];
  baseNotes: UpstreamNoteSnapshot[];
  detachedAt: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
}

export type UpstreamNodeDiffStatus =
  | "upstream_added"
  | "upstream_updated"
  | "conflict"
  | "local_only"
  | "unchanged";

export type UpstreamConflictPolicy = "keep_local_and_copy" | "three_way_merge";

export interface UpstreamNodeDiffItem {
  slug: string;
  title: string;
  status: UpstreamNodeDiffStatus;
  localNodeId: string | null;
  baseContent: string;
  localContent: string;
  upstreamContent: string;
  upstreamTags: string[];
  nodeType?: "file" | "folder";
  parentSlug?: string | null;
  depth?: number;
  mergeResult: MergeResult;
  yamlChanges: Array<{ key: string; before: string; after: string }>;
}

export interface UpstreamDiffReport {
  currentVersion: number;
  upstreamVersion: number;
  hasUpdates: boolean;
  items: UpstreamNodeDiffItem[];
  summary: {
    added: number;
    updated: number;
    conflicts: number;
    localOnly: number;
    unchanged: number;
  };
}

export interface ApplySelectiveUpstreamSyncResult {
  nextNodes: Node[];
  appliedSlugs: string[];
  createdCopyNodes: Node[];
  updatedBaseNotes: UpstreamNoteSnapshot[];
  skippedLocalProtectedSlugs: string[];
}

export function normalizeNoteSlug(titleOrSlug: string): string {
  return (
    titleOrSlug
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "untitled"
  );
}

export function extractUpstreamNotesFromPayload(
  payload: Record<string, unknown> | null | undefined,
  fallbackTitle: string,
  fallbackSlug: string,
): UpstreamNoteSnapshot[] {
  const rawList =
    Array.isArray(payload?.nodes) && payload.nodes.length > 0
      ? payload.nodes
      : Array.isArray(payload?.notes) && payload.notes.length > 0
        ? payload.notes
        : null;

  if (rawList) {
    const records = rawList.filter(
      (item): item is Record<string, unknown> => Boolean(item && typeof item === "object"),
    );
    const idToSlug = new Map<string, string>();
    const parsedDrafts = records.map((rec) => {
      const title =
        typeof rec.title === "string" && rec.title.trim()
          ? rec.title.trim()
          : typeof rec.name === "string" && rec.name.trim()
            ? rec.name.trim()
            : fallbackTitle;
      const slug =
        typeof rec.slug === "string" && rec.slug.trim()
          ? normalizeNoteSlug(rec.slug)
          : normalizeNoteSlug(title);
      const id = typeof rec.id === "string" && rec.id.trim() ? rec.id.trim() : undefined;
      if (id) idToSlug.set(id, slug);
      const type: "file" | "folder" = rec.type === "folder" ? "folder" : "file";
      const parentId =
        typeof rec.parentId === "string" && rec.parentId.trim() ? rec.parentId.trim() : null;
      const parentSlugRaw =
        typeof rec.parentSlug === "string" && rec.parentSlug.trim()
          ? normalizeNoteSlug(rec.parentSlug)
          : null;
      const depth =
        typeof rec.depth === "number" && Number.isFinite(rec.depth) && rec.depth >= 0
          ? rec.depth
          : 0;
      const content = typeof rec.content === "string" ? rec.content : "";
      const tags = Array.isArray(rec.tags)
        ? rec.tags.filter((t): t is string => typeof t === "string" && Boolean(t.trim()))
        : [];
      return { id, slug, title, content, tags, type, parentId, parentSlugRaw, depth };
    });

    const normalized: UpstreamNoteSnapshot[] = parsedDrafts.map((d) => ({
      ...(d.id ? { id: d.id } : {}),
      slug: d.slug,
      title: d.title,
      content: d.content,
      tags: d.tags,
      type: d.type,
      parentId: d.parentId,
      parentSlug: d.parentSlugRaw ?? (d.parentId ? idToSlug.get(d.parentId) ?? null : null),
      depth: d.depth,
    }));

    if (normalized.length > 0) return normalized;
  }

  const singleMarkdown =
    typeof payload?.markdown === "string"
      ? payload.markdown
      : `# ${fallbackTitle}\n`;
  return [
    {
      slug: normalizeNoteSlug(fallbackSlug || fallbackTitle),
      title: fallbackTitle,
      content: singleMarkdown,
      tags: [],
    },
  ];
}

function serializeYamlValue(val: unknown): string {
  if (Array.isArray(val)) return val.map((v) => String(v)).join(", ");
  if (val === null || val === undefined) return "";
  return String(val);
}

function computeYamlChanges(
  beforeMarkdown: string,
  afterMarkdown: string,
): Array<{ key: string; before: string; after: string }> {
  const beforeMap = new Map(
    parseFrontmatter(beforeMarkdown || "").properties.map((p) => [
      p.key,
      serializeYamlValue(p.value),
    ]),
  );
  const afterMap = new Map(
    parseFrontmatter(afterMarkdown || "").properties.map((p) => [
      p.key,
      serializeYamlValue(p.value),
    ]),
  );

  const keys = Array.from(new Set([...beforeMap.keys(), ...afterMap.keys()])).sort();
  const changes: Array<{ key: string; before: string; after: string }> = [];
  for (const key of keys) {
    const b = beforeMap.get(key) ?? "";
    const a = afterMap.get(key) ?? "";
    if (b !== a) {
      changes.push({ key, before: b, after: a });
    }
  }
  return changes;
}

/**
 * Pure deterministic node-level diff preview for Scoped Upstream Sync (`ADR-0032` AC-4).
 * Never mutates local nodes, Scope A user preferences, or upstream payloads.
 */
export function computeUpstreamDiffPreview(params: {
  localNodes: readonly Node[];
  baseNotes: readonly UpstreamNoteSnapshot[];
  upstreamNotes: readonly UpstreamNoteSnapshot[];
  currentVersion: number;
  upstreamVersion: number;
}): UpstreamDiffReport {
  const localBySlug = new Map<string, Node>();
  for (const node of params.localNodes) {
    const slug = normalizeNoteSlug(node.name);
    const existing = localBySlug.get(slug);
    if (!existing || (existing.type === "folder" && node.type === "file")) {
      localBySlug.set(slug, node);
    }
  }

  const baseBySlug = new Map<string, UpstreamNoteSnapshot>();
  for (const base of params.baseNotes) {
    baseBySlug.set(normalizeNoteSlug(base.slug || base.title), base);
  }

  const upstreamBySlug = new Map<string, UpstreamNoteSnapshot>();
  for (const up of params.upstreamNotes) {
    upstreamBySlug.set(normalizeNoteSlug(up.slug || up.title), up);
  }

  const allSlugs = Array.from(
    new Set([
      ...upstreamBySlug.keys(),
      ...localBySlug.keys(),
      ...baseBySlug.keys(),
    ]),
  );

  const items: UpstreamNodeDiffItem[] = [];
  const summary = {
    added: 0,
    updated: 0,
    conflicts: 0,
    localOnly: 0,
    unchanged: 0,
  };

  for (const slug of allSlugs) {
    const localNode = localBySlug.get(slug) ?? null;
    const baseNote = baseBySlug.get(slug) ?? null;
    const upstreamNote = upstreamBySlug.get(slug) ?? null;

    const baseContent = baseNote?.content ?? "";
    const localContent = localNode?.content ?? "";
    const upstreamContent = upstreamNote?.content ?? "";
    const title = upstreamNote?.title || localNode?.name || baseNote?.title || slug;
    const nodeType: "file" | "folder" =
      upstreamNote?.type === "folder" || baseNote?.type === "folder" || localNode?.type === "folder"
        ? "folder"
        : "file";
    const parentSlug = upstreamNote?.parentSlug ?? baseNote?.parentSlug ?? null;
    const depth = upstreamNote?.depth ?? localNode?.depth ?? baseNote?.depth ?? 0;

    const mergeResult = VcsDiffEngine.threeWayMerge(
      baseContent,
      localContent,
      upstreamContent,
    );
    const yamlChanges = upstreamNote
      ? computeYamlChanges(localNode ? localContent : baseContent, upstreamContent)
      : [];

    let status: UpstreamNodeDiffStatus;
    if (upstreamNote && !localNode) {
      status = "upstream_added";
      summary.added += 1;
    } else if (!upstreamNote && localNode) {
      status = "local_only";
      summary.localOnly += 1;
    } else if (!upstreamNote && !localNode) {
      continue;
    } else if (localContent === upstreamContent) {
      status = "unchanged";
      summary.unchanged += 1;
    } else if (upstreamContent === baseContent) {
      status = "local_only";
      summary.localOnly += 1;
    } else if (localContent === baseContent) {
      status = "upstream_updated";
      summary.updated += 1;
    } else {
      status = "conflict";
      summary.conflicts += 1;
    }

    items.push({
      slug,
      title,
      status,
      localNodeId: localNode?.id ?? null,
      baseContent,
      localContent,
      upstreamContent,
      upstreamTags: upstreamNote?.tags ?? [],
      nodeType,
      parentSlug,
      depth,
      mergeResult,
      yamlChanges,
    });
  }

  const orderedItems = items.some((i) => i.nodeType === "folder")
    ? [...items].sort((a, b) => {
        const aType = a.nodeType === "folder" ? 0 : 1;
        const bType = b.nodeType === "folder" ? 0 : 1;
        if (aType !== bType) return aType - bType;
        return (a.depth ?? 0) - (b.depth ?? 0);
      })
    : items;

  const hasUpdates =
    params.upstreamVersion > params.currentVersion ||
    summary.added > 0 ||
    summary.updated > 0 ||
    summary.conflicts > 0;

  return {
    currentVersion: params.currentVersion,
    upstreamVersion: params.upstreamVersion,
    hasUpdates,
    items: orderedItems,
    summary,
  };
}

/**
 * Pure selective apply: applies only explicitly selected upstream nodes, preserves `local_only`
 * edits untouched, and never silently overwrites conflicting local Markdown files.
 */
export function applySelectiveUpstreamSync(params: {
  localNodes: readonly Node[];
  diffReport: UpstreamDiffReport;
  selectedSlugs: readonly string[];
  conflictPolicy?: UpstreamConflictPolicy;
}): ApplySelectiveUpstreamSyncResult {
  const selectedSet = new Set(params.selectedSlugs.map((s) => normalizeNoteSlug(s)));
  const policy = params.conflictPolicy ?? "keep_local_and_copy";
  const nextNodes = params.localNodes.map((node) => ({ ...node }));
  const nodeIndexById = new Map<string, number>();
  nextNodes.forEach((n, idx) => nodeIndexById.set(n.id, idx));

  const appliedSlugs: string[] = [];
  const createdCopyNodes: Node[] = [];
  const skippedLocalProtectedSlugs: string[] = [];

  for (const item of params.diffReport.items) {
    if (!selectedSet.has(item.slug)) {
      if (item.localNodeId) skippedLocalProtectedSlugs.push(item.slug);
      continue;
    }

    if (item.status === "local_only" || item.status === "unchanged") {
      skippedLocalProtectedSlugs.push(item.slug);
      continue;
    }

    if (item.status === "upstream_added") {
      const resolvedParent = item.parentSlug
        ? nextNodes.find(
            (n) =>
              n.type === "folder" &&
              normalizeNoteSlug(n.name) === normalizeNoteSlug(item.parentSlug!),
          )
        : undefined;
      const addedNode: Node = {
        id: `upstream-${item.slug}-v${params.diffReport.upstreamVersion}`,
        name: item.title,
        content: item.upstreamContent,
        type: item.nodeType ?? "file",
        parentId: resolvedParent?.id ?? null,
        depth: resolvedParent ? resolvedParent.depth + 1 : (item.depth ?? 0),
        tags: Array.from(new Set([...item.upstreamTags, "upstream-sync"])),
      };
      nextNodes.push(addedNode);
      nodeIndexById.set(addedNode.id, nextNodes.length - 1);
      appliedSlugs.push(item.slug);
      continue;
    }

    if (item.status === "upstream_updated" && item.localNodeId) {
      const idx = nodeIndexById.get(item.localNodeId);
      if (idx !== undefined) {
        nextNodes[idx] = {
          ...nextNodes[idx],
          content: item.mergeResult.mergedContent || item.upstreamContent,
        };
        appliedSlugs.push(item.slug);
      }
      continue;
    }

    if (item.status === "conflict") {
      if (policy === "three_way_merge" && !item.mergeResult.hasConflicts && item.localNodeId) {
        const idx = nodeIndexById.get(item.localNodeId);
        if (idx !== undefined) {
          nextNodes[idx] = {
            ...nextNodes[idx],
            content: item.mergeResult.mergedContent,
          };
          appliedSlugs.push(item.slug);
          continue;
        }
      }

      // Non-destructive default (and conflict fallback): keep local .md 100% untouched + side copy
      skippedLocalProtectedSlugs.push(item.slug);
      const copyTitle = `${item.title} (Upstream v${params.diffReport.upstreamVersion})`;
      const existingCopyIdx = nextNodes.findIndex(
        (n) => n.type === "file" && n.name.toLowerCase() === copyTitle.toLowerCase(),
      );
      const copyBody =
        policy === "three_way_merge" && item.mergeResult.hasConflicts
          ? item.mergeResult.mergedContent
          : item.upstreamContent;
      const copyNode: Node = {
        id: `upstream-copy-${item.slug}-v${params.diffReport.upstreamVersion}`,
        name: copyTitle,
        content: copyBody,
        type: "file",
        parentId: null,
        depth: 0,
        tags: Array.from(new Set([...item.upstreamTags, "upstream-copy"])),
      };
      if (existingCopyIdx >= 0) {
        nextNodes[existingCopyIdx] = { ...nextNodes[existingCopyIdx], content: copyBody };
      } else {
        nextNodes.push(copyNode);
      }
      createdCopyNodes.push(copyNode);
      appliedSlugs.push(item.slug);
    }
  }

  const updatedBaseNotes: UpstreamNoteSnapshot[] = params.diffReport.items
    .filter((item) => item.upstreamContent.length > 0 && selectedSet.has(item.slug))
    .map((item) => ({
      slug: item.slug,
      title: item.title,
      content: item.upstreamContent,
      tags: item.upstreamTags,
    }));

  return {
    nextNodes,
    appliedSlugs,
    createdCopyNodes,
    updatedBaseNotes,
    skippedLocalProtectedSlugs,
  };
}

/**
 * Remix fork scaffold (`ADR-0032`): extracts structural headings & provenance YAML
 * without cloning body text verbatim so learners synthesize in their own words.
 */
export function buildRemixScaffoldContent(params: {
  title: string;
  content: string;
  sourceTitle: string;
  sourceAuthorHandle: string;
  sourceWorkId?: string | null;
  upstreamVersion: number;
}): string {
  const headings = (params.content || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^#{1,3}\s+/.test(l))
    .slice(0, 8);

  const outlineLines =
    headings.length > 0
      ? headings.map((h) => `${h}\n- _Your remix notes & synthesis here..._`)
      : [
          `## Key Claims from ${params.sourceTitle}`,
          "- _Restate the core argument in your own words..._",
          "",
          "## Personal Evidence & Counterexamples",
          "- [[Related Local Note]]",
        ];

  return [
    "---",
    `title: "${params.title.replace(/"/g, '\\"')}"`,
    "fork_mode: remix",
    `forked_from: "${params.sourceTitle.replace(/"/g, '\\"')}"`,
    `upstream_author: "${params.sourceAuthorHandle}"`,
    `upstream_version: ${Math.max(1, params.upstreamVersion)}`,
    ...(params.sourceWorkId ? [`source_work_id: "${params.sourceWorkId}"`] : []),
    "tags: [remix, synthesis]",
    "---",
    "",
    `# ${params.title} (Remix Scaffold)`,
    "",
    `> Remixed from **${params.sourceTitle}** (${params.sourceAuthorHandle} · v${Math.max(1, params.upstreamVersion)}).`,
    "",
    ...outlineLines,
    "",
  ].join("\n");
}
