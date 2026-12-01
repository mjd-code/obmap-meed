import { parseFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import { VcsDiffEngine, type MergeResult } from "@/domains/vcs/shared/utils/vcsDiffEngine";
import type { Node } from "@/domains/graph/shared/utils/graph.types";

export interface RealYamlDiffEntry {
  key: string;
  before: string;
  after: string;
}

export interface RealNodeDiffSummary {
  hasBaseline: boolean;
  hasChanges: boolean;
  nodeTitle: string;
  markdownBase: string;
  markdownBefore: string;
  markdownAfter: string;
  yamlChanges: RealYamlDiffEntry[];
  structureDelta: string;
  mergeResult: MergeResult;
}

function serializeYamlValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (value === undefined || value === null || value === "") return "(kosong)";
  return String(value);
}

/**
 * Menghitung Visual 3-Way Diff nyata antara catatan yang sedang aktif
 * dengan snapshot cadangan terbaru pada vault aktif.
 */
export function computeRealNodeDiff(
  targetNode: Node | null,
  snapshotNodes: readonly Node[],
): RealNodeDiffSummary {
  if (!targetNode) {
    return {
      hasBaseline: false,
      hasChanges: false,
      nodeTitle: "Belum ada catatan aktif",
      markdownBase: "",
      markdownBefore: "",
      markdownAfter: "",
      yamlChanges: [],
      structureDelta: "Buka atau pilih catatan Markdown untuk melihat visual diff.",
      mergeResult: VcsDiffEngine.threeWayMerge("", "", ""),
    };
  }

  const afterContent = targetNode.content ?? "";
  const nodeTitle = targetNode.name.endsWith(".md") ? targetNode.name : `${targetNode.name}.md`;

  if (snapshotNodes.length === 0) {
    return {
      hasBaseline: false,
      hasChanges: false,
      nodeTitle,
      markdownBase: afterContent,
      markdownBefore: "",
      markdownAfter: afterContent,
      yamlChanges: [],
      structureDelta: "Belum ada snapshot pembanding — buat snapshot pertama untuk melacak diff.",
      mergeResult: VcsDiffEngine.threeWayMerge(afterContent, afterContent, afterContent),
    };
  }

  const baseNode =
    snapshotNodes.find((n) => n.id === targetNode.id) ??
    snapshotNodes.find((n) => n.name.toLowerCase() === targetNode.name.toLowerCase()) ??
    null;

  const beforeContent = baseNode?.content ?? "";
  const beforeFm = parseFrontmatter(beforeContent);
  const afterFm = parseFrontmatter(afterContent);

  const beforeMap = new Map(beforeFm.properties.map((p) => [p.key, serializeYamlValue(p.value)]));
  const afterMap = new Map(afterFm.properties.map((p) => [p.key, serializeYamlValue(p.value)]));
  const allKeys = Array.from(new Set([...beforeMap.keys(), ...afterMap.keys()]));

  const yamlChanges: RealYamlDiffEntry[] = [];
  for (const key of allKeys) {
    const bVal = beforeMap.get(key) ?? "(tidak ada)";
    const aVal = afterMap.get(key) ?? "(dihapus)";
    if (bVal !== aVal) {
      yamlChanges.push({ key, before: bVal, after: aVal });
    }
  }

  const beforeLines = beforeContent ? beforeContent.split(/\r?\n/) : [];
  const afterLines = afterContent ? afterContent.split(/\r?\n/) : [];
  const beforeSet = new Set(beforeLines);
  const afterSet = new Set(afterLines);
  const addedCount = afterLines.filter((line) => !beforeSet.has(line)).length;
  const removedCount = beforeLines.filter((line) => !afterSet.has(line)).length;
  const hasChanges = beforeContent !== afterContent;

  const structureDelta = !baseNode
    ? `Berkas baru (+${afterLines.length} baris Markdown)`
    : hasChanges
      ? `+${addedCount} baris ditambah · -${removedCount} baris diubah/dihapus · ${yamlChanges.length} properti YAML berubah`
      : "Identik dengan snapshot terakhir";

  return {
    hasBaseline: true,
    hasChanges,
    nodeTitle,
    markdownBase: beforeContent,
    markdownBefore: beforeContent,
    markdownAfter: afterContent,
    yamlChanges,
    structureDelta,
    mergeResult: VcsDiffEngine.threeWayMerge(beforeContent, beforeContent, afterContent),
  };
}
