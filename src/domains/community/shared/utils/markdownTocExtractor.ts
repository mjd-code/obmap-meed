import type { GraphData, Link, Node } from "@/domains/graph/shared/utils/graph.types";

export interface TocEntry {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

export function slugifyHeading(text: string): string {
  return String(text ?? "")
    .toLowerCase()
    .trim()
    .replace(/`+/g, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section";
}

function stripLeadingFrontmatter(markdown: string): string {
  return (markdown ?? "").replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/, "");
}

/**
 * Extracts deterministic h1..h3 Table of Contents entries from Markdown,
 * ignoring YAML frontmatter and fenced code blocks.
 */
export function extractMarkdownToc(markdown: string): TocEntry[] {
  const body = stripLeadingFrontmatter(markdown);
  if (!body.trim()) return [];

  const lines = body.split(/\r?\n/);
  const entries: TocEntry[] = [];
  const usedCounts = new Map<string, number>();
  let inFence = false;
  let fenceMarker = "";

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const fenceMatch = trimmed.match(/^(```+|~~~+)/);
    if (fenceMatch) {
      const markerChar = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceMarker = markerChar;
      } else if (fenceMarker === markerChar) {
        inFence = false;
        fenceMarker = "";
      }
      continue;
    }
    if (inFence) continue;

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+?)\s*#*$/);
    if (!headingMatch) continue;

    const level = headingMatch[1].length as 1 | 2 | 3;
    const text = headingMatch[2].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
    if (!text) continue;

    const baseId = slugifyHeading(text);
    const seenCount = usedCounts.get(baseId) ?? 0;
    usedCounts.set(baseId, seenCount + 1);
    const id = seenCount === 0 ? baseId : `${baseId}-${seenCount + 1}`;
    entries.push({ id, level, text });
  }

  return entries;
}

function getEndpointId(endpoint: string | Node): string {
  return typeof endpoint === "string" ? endpoint : endpoint.id;
}

export interface LocalNeighborhoodGraph {
  centerNode: Node | null;
  neighbors: Array<{
    node: Node;
    direction: "incoming" | "outgoing" | "hierarchy";
    linkType: Link["type"];
  }>;
  subgraph: GraphData;
}

/** Builds a clean 1-hop neighborhood subgraph centered on `activeNoteId`. */
export function buildLocalNeighborhoodGraph(
  fullGraph: GraphData,
  activeNoteId?: string | null,
): LocalNeighborhoodGraph {
  if (!activeNoteId || !fullGraph?.nodes?.length) {
    return {
      centerNode: null,
      neighbors: [],
      subgraph: { nodes: [], links: [] },
    };
  }

  const nodeById = new Map<string, Node>(fullGraph.nodes.map((n) => [n.id, n]));
  const centerNode = nodeById.get(activeNoteId) ?? null;
  if (!centerNode) {
    return {
      centerNode: null,
      neighbors: [],
      subgraph: { nodes: [], links: [] },
    };
  }

  const relatedLinks: Link[] = [];
  const neighborMap = new Map<
    string,
    { node: Node; direction: "incoming" | "outgoing" | "hierarchy"; linkType: Link["type"] }
  >();

  for (const link of fullGraph.links) {
    const srcId = getEndpointId(link.source as string | Node);
    const tgtId = getEndpointId(link.target as string | Node);
    if (srcId === tgtId) continue;

    if (srcId === activeNoteId && nodeById.has(tgtId)) {
      const targetNode = nodeById.get(tgtId)!;
      relatedLinks.push({ source: srcId, target: tgtId, type: link.type });
      if (!neighborMap.has(tgtId)) {
        neighborMap.set(tgtId, {
          node: targetNode,
          direction: link.type === "hierarchy" ? "hierarchy" : "outgoing",
          linkType: link.type,
        });
      }
    } else if (tgtId === activeNoteId && nodeById.has(srcId)) {
      const sourceNode = nodeById.get(srcId)!;
      relatedLinks.push({ source: srcId, target: tgtId, type: link.type });
      if (!neighborMap.has(srcId)) {
        neighborMap.set(srcId, {
          node: sourceNode,
          direction: link.type === "hierarchy" ? "hierarchy" : "incoming",
          linkType: link.type,
        });
      }
    }
  }

  const neighbors = Array.from(neighborMap.values());
  return {
    centerNode,
    neighbors,
    subgraph: {
      nodes: [centerNode, ...neighbors.map((n) => n.node)],
      links: relatedLinks,
    },
  };
}
