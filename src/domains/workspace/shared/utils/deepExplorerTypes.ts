import type { Node } from "@/global/types/graph.types";
import type {
  GraphSolverKind,
  PortfolioStudyStage,
  PresentationLens,
  PublishVisibility,
  ReorganizeBy,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

export interface DeepExplorerItem {
  id: string;
  name: string;
  folderPath: string;
  type: Node["type"];
  depth: number;
  tags: string[];
  outgoingLinks: string[];
  backlinks: string[];
  keyword: string;
  epistemicStatus: PortfolioStudyStage;
  visibility: PublishVisibility;
  lensOverride?: PresentationLens;
  rawNode: Node;
}

export interface DeepExplorerGroup {
  key: string;
  items: DeepExplorerItem[];
}

export interface DiagramSolverMeta {
  id: GraphSolverKind;
  label: string;
  description: string;
}

export interface DeterministicDiagramNode {
  id: string;
  label: string;
  x: number;
  y: number;
  group: string;
  depth: number;
}

export interface DeterministicDiagramEdge {
  from: string;
  to: string;
}

export const DIAGRAM_SOLVERS: readonly DiagramSolverMeta[] = [
  { id: "mindmap", label: "Mindmap", description: "Peta pikiran bercabang dua sisi dari topik sentral." },
  { id: "fishbone", label: "Fishbone", description: "Diagram tulang ikan sebab-akibat dengan tulang punggung horizontal." },
  { id: "timeline", label: "Timeline", description: "Linimasa milestone kronologis sejajar sumbu waktu." },
  { id: "argument-map", label: "Argument Map", description: "Peta premis dan bukti berlapis atas-ke-bawah." },
  { id: "skill-tree", label: "Skill Tree", description: "Pohon prasyarat kompetensi progresif kiri-ke-kanan." },
] as const;

const EPISTEMIC_STAGES: readonly PortfolioStudyStage[] = [
  "mastered",
  "published",
  "evergreen",
  "budding",
  "seedling",
];

function extractWikilinks(node: Node): string[] {
  const collected = new Set<string>(node.wikilinks ?? []);
  const matches = node.content.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g);
  if (matches) {
    for (const token of matches) {
      const clean = token.slice(2, -2).split("|")[0]?.trim();
      if (clean) collected.add(clean);
    }
  }
  return Array.from(collected);
}

function buildFolderPath(node: Node, byId: Map<string, Node>): string {
  const parts: string[] = [];
  let cursor = node.parentId ? byId.get(node.parentId) : undefined;
  let guard = 0;
  while (cursor && guard < 16) {
    parts.unshift(cursor.name);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    guard += 1;
  }
  return parts.length > 0 ? parts.join(" / ") : "Root";
}

function resolveEpistemicStatus(node: Node, backlinksCount: number, outgoingCount: number): PortfolioStudyStage {
  const fmMatch = node.content.match(/epistemic_status\s*:\s*([a-zA-Z_-]+)/i);
  const candidate = fmMatch?.[1]?.toLowerCase() as PortfolioStudyStage | undefined;
  if (candidate && EPISTEMIC_STAGES.includes(candidate)) return candidate;
  for (const tag of node.tags) {
    const normalized = tag.toLowerCase() as PortfolioStudyStage;
    if (EPISTEMIC_STAGES.includes(normalized)) return normalized;
  }
  if (backlinksCount >= 2) return "evergreen";
  if (outgoingCount > 0) return "budding";
  return "seedling";
}

function deriveKeyword(node: Node): string {
  if (node.tags.length > 0 && node.tags[0]) return node.tags[0].toLowerCase();
  const token = node.name.split(/[\s-_]+/).find((part) => part.length > 2);
  return (token ?? node.name).toLowerCase();
}

/** Project workspace `Node[]` into enriched Deep Explorer items with backlinks & `.sidra/config.json` overrides. */
export function buildDeepExplorerItems(
  nodes: Node[],
  nodeOverrides: Record<string, { visibility: PublishVisibility; lens?: PresentationLens }>,
  defaultVisibility: PublishVisibility,
): DeepExplorerItem[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const noteNodes = nodes.some((n) => n.type !== "folder")
    ? nodes.filter((n) => n.type !== "folder")
    : nodes;

  const outgoingById = new Map<string, string[]>();
  const backlinksByNameLower = new Map<string, string[]>();

  for (const node of noteNodes) {
    const links = extractWikilinks(node);
    outgoingById.set(node.id, links);
    for (const targetName of links) {
      const key = targetName.toLowerCase();
      const existing = backlinksByNameLower.get(key) ?? [];
      if (!existing.includes(node.name)) existing.push(node.name);
      backlinksByNameLower.set(key, existing);
    }
  }

  return noteNodes.map((node) => {
    const outgoingLinks = outgoingById.get(node.id) ?? [];
    const backlinks = backlinksByNameLower.get(node.name.toLowerCase()) ?? [];
    const override = nodeOverrides[node.id];
    return {
      id: node.id,
      name: node.name,
      folderPath: buildFolderPath(node, byId),
      type: node.type,
      depth: node.depth,
      tags: node.tags,
      outgoingLinks,
      backlinks,
      keyword: deriveKeyword(node),
      epistemicStatus: resolveEpistemicStatus(node, backlinks.length, outgoingLinks.length),
      visibility: override?.visibility ?? defaultVisibility,
      lensOverride: override?.lens,
      rawNode: node,
    };
  });
}

export function filterDeepExplorerItems(
  items: DeepExplorerItem[],
  opts: { query: string; maxDepth: number; branchFilter: string; showOrphans: boolean },
): DeepExplorerItem[] {
  const q = opts.query.trim().toLowerCase();
  return items.filter((item) => {
    if (item.depth > opts.maxDepth) return false;
    if (
      opts.branchFilter !== "all" &&
      item.folderPath !== opts.branchFilter &&
      !item.folderPath.startsWith(`${opts.branchFilter} /`)
    ) {
      return false;
    }
    if (!opts.showOrphans && item.backlinks.length === 0 && item.outgoingLinks.length === 0) {
      return false;
    }
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.folderPath.toLowerCase().includes(q) ||
      item.keyword.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q))
    );
  });
}

export function groupKeyForExplorerItem(item: DeepExplorerItem, by: ReorganizeBy): string {
  switch (by) {
    case "hierarchy":
      return item.folderPath;
    case "properties":
      return `epistemic_status: ${item.epistemicStatus}`;
    case "tags":
      return `#${item.tags[0] ?? "untagged"}`;
    case "backlinks":
      return `${item.backlinks.length} [[backlinks]]`;
    case "keywords":
      return item.keyword;
  }
}

export function groupDeepExplorerItems(items: DeepExplorerItem[], by: ReorganizeBy): DeepExplorerGroup[] {
  const buckets = new Map<string, DeepExplorerItem[]>();
  for (const item of items) {
    const key = groupKeyForExplorerItem(item, by);
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }
  return Array.from(buckets.entries()).map(([key, bucket]) => ({ key, items: bucket }));
}

/** Deterministic non-physics coordinate solver for Deep Explorer Diagram lens. */
export function buildDeterministicDiagramLayout(
  items: DeepExplorerItem[],
  solver: GraphSolverKind,
): { nodes: DeterministicDiagramNode[]; edges: DeterministicDiagramEdge[] } {
  const limited = items.slice(0, 12);
  if (limited.length === 0) return { nodes: [], edges: [] };

  const nodes: DeterministicDiagramNode[] = [];
  const edges: DeterministicDiagramEdge[] = [];

  if (solver === "timeline") {
    const step = limited.length > 1 ? 420 / (limited.length - 1) : 0;
    limited.forEach((item, idx) => {
      const x = Math.round(50 + idx * step);
      const y = idx % 2 === 0 ? 64 : 156;
      nodes.push({ id: item.id, label: item.name, x, y, group: item.folderPath, depth: item.depth });
      if (idx > 0) edges.push({ from: limited[idx - 1].id, to: item.id });
    });
    return { nodes, edges };
  }

  if (solver === "fishbone") {
    const head = limited[0];
    nodes.push({ id: head.id, label: head.name, x: 455, y: 110, group: head.folderPath, depth: head.depth });
    limited.slice(1).forEach((item, idx) => {
      const topSide = idx % 2 === 0;
      const col = Math.floor(idx / 2);
      const x = Math.round(90 + col * 95);
      const y = topSide ? 44 : 176;
      nodes.push({ id: item.id, label: item.name, x, y, group: item.folderPath, depth: item.depth });
      edges.push({ from: item.id, to: head.id });
    });
    return { nodes, edges };
  }

  if (solver === "argument-map" || solver === "skill-tree") {
    const byDepth = new Map<number, DeepExplorerItem[]>();
    for (const item of limited) {
      const list = byDepth.get(item.depth) ?? [];
      list.push(item);
      byDepth.set(item.depth, list);
    }
    const levels = Array.from(byDepth.keys()).sort((a, b) => a - b);
    levels.forEach((lvl, lvlIdx) => {
      const row = byDepth.get(lvl) ?? [];
      row.forEach((item, posIdx) => {
        const x =
          solver === "skill-tree"
            ? Math.round(80 + lvlIdx * Math.max(110, 340 / Math.max(1, levels.length - 1)))
            : Math.round(((posIdx + 1) * 520) / (row.length + 1));
        const y =
          solver === "skill-tree"
            ? Math.round(((posIdx + 1) * 220) / (row.length + 1))
            : Math.round(44 + lvlIdx * Math.min(72, 140 / Math.max(1, levels.length - 1)));
        nodes.push({ id: item.id, label: item.name, x, y, group: item.folderPath, depth: item.depth });
        if (lvlIdx > 0) {
          const prevLevel = byDepth.get(levels[lvlIdx - 1]) ?? [];
          if (prevLevel[0]) edges.push({ from: prevLevel[0].id, to: item.id });
        }
      });
    });
    return { nodes, edges };
  }

  // Default: deterministic balanced `mindmap`
  const center = limited[0];
  nodes.push({ id: center.id, label: center.name, x: 260, y: 110, group: center.folderPath, depth: center.depth });
  limited.slice(1).forEach((item, idx) => {
    const rightSide = idx % 2 === 0;
    const slot = Math.floor(idx / 2);
    const totalPerSide = Math.ceil((limited.length - 1) / 2);
    const y = Math.round(((slot + 1) * 210) / (totalPerSide + 1));
    const x = rightSide ? 415 : 105;
    nodes.push({ id: item.id, label: item.name, x, y, group: item.folderPath, depth: item.depth });
    edges.push({ from: center.id, to: item.id });
  });
  return { nodes, edges };
}
