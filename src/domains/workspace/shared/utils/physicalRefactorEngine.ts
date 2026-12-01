/**
 * Physical Refactoring Engine (`AC-4`, `docs/2-specs/canvas-and-views.md` & `ADR-0025`).
 *
 * Replaces fake `#reorg-*` tag injection with deterministic folder creation,
 * node reparenting (`parentId`, `depth`), path-qualified `[[oldFolder/Note]]`
 * wikilink rewriting across vault notes, and a Visual Diff preview before execution.
 */

import type { Node } from "@/global/types/graph.types";
import type { ReorganizeBy } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import {
  groupKeyForExplorerItem,
  type DeepExplorerItem,
} from "@/domains/workspace/shared/utils/deepExplorerTypes";

export interface PhysicalRefactorItemDiff {
  nodeId: string;
  nodeName: string;
  groupKey: string;
  targetFolderName: string;
  oldFolderPath: string;
  newFolderPath: string;
  beforeParentId: string | null;
  afterParentId: string;
  rewrittenWikilinksCount: number;
  diffLines: [string, string];
}

export interface PhysicalRefactorPlan {
  reorganizeBy: ReorganizeBy;
  itemDiffs: PhysicalRefactorItemDiff[];
  createdFoldersCount: number;
  movedNotesCount: number;
  rewrittenLinksTotal: number;
  unifiedDiffText: string;
  nextNodes: Node[];
}

/** Normalize a group key (e.g. `#epistemology` or `epistemic_status: evergreen`) into a clean folder name. */
export function deriveTargetFolderName(groupKey: string, by: ReorganizeBy): string {
  const trimmed = groupKey.trim();
  if (by === "tags") {
    const clean = trimmed.replace(/^#+/, "").trim();
    return clean || "untagged";
  }
  if (by === "properties") {
    const afterColon = trimmed.split(":")[1]?.trim();
    return afterColon || trimmed.replace(/[^a-zA-Z0-9_-]+/g, "-");
  }
  if (by === "backlinks") {
    const countMatch = trimmed.match(/^(\d+)/);
    return countMatch ? `backlinks-${countMatch[1]}` : "backlinks";
  }
  if (by === "hierarchy") {
    const lastSegment = trimmed.split("/").pop()?.trim();
    return lastSegment && lastSegment !== "Root" ? lastSegment : "General";
  }
  return trimmed.replace(/[\\/:*?"<>|#]+/g, "-").trim() || "General";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Rewrite path-qualified wikilinks `[[oldFolder/Note]]` (and `[[Note]]` when moved into `newFolder`
 * if already path-qualified) across a markdown document.
 */
export function rewriteMovedNoteWikilinks(
  content: string,
  noteName: string,
  oldFolderPath: string,
  newFolderName: string,
): { content: string; count: number } {
  if (!content) return { content, count: 0 };
  const cleanNote = noteName.replace(/\.md$/i, "").trim();
  const oldPrefix =
    oldFolderPath && oldFolderPath !== "Root"
      ? oldFolderPath
          .split("/")
          .map((s) => s.trim())
          .filter(Boolean)
          .join("/")
      : "";

  let count = 0;
  let next = content;

  if (oldPrefix) {
    const qualifiedPattern = new RegExp(
      `(!?\\[\\[)${escapeRegExp(`${oldPrefix}/${cleanNote}`)}(#[^\\]|]+)?(\\|[^\\]]+)?(\\]\\])`,
      "gi",
    );
    next = next.replace(qualifiedPattern, (_m, open, heading = "", alias = "", close) => {
      count += 1;
      return `${open}${newFolderName}/${cleanNote}${heading}${alias}${close}`;
    });
  }

  return { content: next, count };
}

/**
 * Build a deterministic Physical Refactoring Plan with Visual Diff Preview and next `Node[]` state.
 * Never injects `#reorg-*` tags.
 */
export function buildPhysicalRefactorPlan(
  allNodes: Node[],
  filteredItems: DeepExplorerItem[],
  reorganizeBy: ReorganizeBy,
): PhysicalRefactorPlan {
  const nextNodes: Node[] = allNodes.map((n) => ({
    ...n,
    tags: [...(n.tags ?? [])],
    wikilinks: n.wikilinks ? [...n.wikilinks] : undefined,
  }));

  const folderByNameLower = new Map<string, Node>();
  for (const node of nextNodes) {
    if (node.type === "folder" && !node.parentId) {
      folderByNameLower.set(node.name.toLowerCase(), node);
    }
  }

  let createdFoldersCount = 0;
  const itemDiffs: PhysicalRefactorItemDiff[] = [];

  for (const item of filteredItems) {
    const targetNode = nextNodes.find((n) => n.id === item.id);
    if (!targetNode || targetNode.type === "folder") continue;

    const groupKey = groupKeyForExplorerItem(item, reorganizeBy);
    const targetFolderName = deriveTargetFolderName(groupKey, reorganizeBy);
    let folderNode = folderByNameLower.get(targetFolderName.toLowerCase());

    if (!folderNode) {
      folderNode = {
        id: `folder-reorg-${targetFolderName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        name: targetFolderName,
        type: "folder",
        content: "",
        parentId: null,
        depth: 0,
        tags: [],
      };
      nextNodes.push(folderNode);
      folderByNameLower.set(targetFolderName.toLowerCase(), folderNode);
      createdFoldersCount += 1;
    }

    const beforeParentId = targetNode.parentId ?? null;
    const afterParentId = folderNode.id;
    const oldFolderPath = item.folderPath || "Root";
    const newFolderPath = folderNode.name;

    targetNode.parentId = afterParentId;
    targetNode.depth = (folderNode.depth ?? 0) + 1;

    let rewrittenWikilinksCount = 0;
    for (const candidate of nextNodes) {
      if (candidate.type === "folder" || !candidate.content) continue;
      const rewritten = rewriteMovedNoteWikilinks(
        candidate.content,
        targetNode.name,
        oldFolderPath,
        newFolderPath,
      );
      if (rewritten.count > 0) {
        candidate.content = rewritten.content;
        rewrittenWikilinksCount += rewritten.count;
      }
    }

    const cleanFileName = targetNode.name.endsWith(".md")
      ? targetNode.name
      : `${targetNode.name}.md`;
    const oldFull =
      oldFolderPath === "Root" ? `/${cleanFileName}` : `/${oldFolderPath}/${cleanFileName}`;
    const newFull = `/${newFolderPath}/${cleanFileName}`;

    itemDiffs.push({
      nodeId: targetNode.id,
      nodeName: targetNode.name,
      groupKey,
      targetFolderName: folderNode.name,
      oldFolderPath,
      newFolderPath,
      beforeParentId,
      afterParentId,
      rewrittenWikilinksCount,
      diffLines: [`- ${oldFull}`, `+ ${newFull}`],
    });
  }

  const movedNotesCount = itemDiffs.filter(
    (d) => d.beforeParentId !== d.afterParentId || d.oldFolderPath !== d.newFolderPath,
  ).length;
  const rewrittenLinksTotal = itemDiffs.reduce((acc, d) => acc + d.rewrittenWikilinksCount, 0);
  const unifiedDiffText = itemDiffs
    .flatMap((d) => [
      ...d.diffLines,
      ...(d.rewrittenWikilinksCount > 0
        ? [`  ~ updated ${d.rewrittenWikilinksCount} [[wikilink]] reference(s)`]
        : []),
    ])
    .join("\n");

  return {
    reorganizeBy,
    itemDiffs,
    createdFoldersCount,
    movedNotesCount,
    rewrittenLinksTotal,
    unifiedDiffText,
    nextNodes,
  };
}
