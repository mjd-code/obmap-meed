/**
 * Lightweight deterministic graph parser & layout solver for the Landing `< 65 KB` Live Sandbox.
 * Zero external graph/codemirror/yaml dependencies.
 */

import type { SandboxModeId } from "@/domains/auth/shared/utils/localGuestSession";

export interface SandboxNoteDraft {
  id: string;
  title: string;
  content: string;
  role: "claim" | "evidence" | "question";
}

export interface SandboxGraphNode {
  id: string;
  title: string;
  role: "claim" | "evidence" | "question" | "emergent";
  noteId?: string;
  isNote: boolean;
  tags: string[];
  xPercent: number;
  yPercent: number;
}

export interface SandboxGraphEdge {
  from: string;
  to: string;
}

export const SANDBOX_MODE_IDS: readonly SandboxModeId[] = [
  "freeform",
  "atlas",
  "studio",
  "study",
] as const;

export const SANDBOX_INITIAL_NOTES: readonly SandboxNoteDraft[] = [
  {
    id: "sandbox-core-thesis",
    title: "Core Thesis",
    role: "claim",
    content: [
      "# Core Thesis: Connected Thinking",
      "",
      "Ideas compound when claims link directly to [[Supporting Evidence]] and [[Open Questions]].",
      "",
      "#synthesis #knowledge-os",
    ].join("\n"),
  },
  {
    id: "sandbox-evidence",
    title: "Supporting Evidence",
    role: "evidence",
    content: [
      "# Supporting Evidence",
      "",
      "Bidirectional references trace back to [[Core Thesis]] without burying primary sources.",
      "",
      "#citations #evidence",
    ].join("\n"),
  },
  {
    id: "sandbox-questions",
    title: "Open Questions",
    role: "question",
    content: [
      "# Open Questions",
      "",
      "How do learners move from [[Core Thesis]] to structured mastery?",
      "",
      "#inquiry",
    ].join("\n"),
  },
] as const;

const WIKILINK_REGEX = /\[\[([^[\]|#]+?)(?:[|#][^[\]]*)?\]\]/g;
const TAG_REGEX = /(?:^|[\s(])#([a-zA-Z][\w-]*)/g;

export function parseSandboxWikilinks(markdown: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const match of markdown.matchAll(WIKILINK_REGEX)) {
    const label = match[1]?.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      found.push(label);
    }
  }
  return found;
}

export function parseSandboxTags(markdown: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const match of markdown.matchAll(TAG_REGEX)) {
    const tag = match[1]?.trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      found.push(tag);
    }
  }
  return found;
}

function positionForIndex(
  index: number,
  total: number,
  mode: SandboxModeId,
  role: SandboxGraphNode["role"],
): { xPercent: number; yPercent: number } {
  if (mode === "atlas") {
    const colX = role === "claim" ? 20 : role === "evidence" ? 50 : 80;
    const sameColOffset = (index % 3) * 24 + 26;
    return { xPercent: colX, yPercent: Math.min(84, sameColOffset) };
  }
  if (mode === "studio") {
    const spacing = total <= 1 ? 50 : 14 + (index * 72) / Math.max(1, total - 1);
    return {
      xPercent: Math.min(86, spacing),
      yPercent: index % 2 === 0 ? 40 : 62,
    };
  }
  if (mode === "study") {
    const stepY = total <= 1 ? 50 : 18 + (index * 64) / Math.max(1, total - 1);
    return {
      xPercent: 50 + (index % 2 === 0 ? -12 : 12),
      yPercent: Math.min(84, stepY),
    };
  }
  // freeform radial cluster
  if (index === 0) return { xPercent: 50, yPercent: 48 };
  const angle = ((index - 1) / Math.max(1, total - 1)) * Math.PI * 2 - Math.PI / 4;
  return {
    xPercent: Math.round(50 + Math.cos(angle) * 30),
    yPercent: Math.round(48 + Math.sin(angle) * 28),
  };
}

export function buildSandboxGraph(
  notes: readonly SandboxNoteDraft[],
  mode: SandboxModeId,
): { nodes: SandboxGraphNode[]; edges: SandboxGraphEdge[]; allTags: string[] } {
  const byTitle = new Map<string, SandboxNoteDraft>();
  notes.forEach((n) => byTitle.set(n.title.toLowerCase(), n));

  const rawNodes: Array<{
    id: string;
    title: string;
    role: SandboxGraphNode["role"];
    noteId?: string;
    isNote: boolean;
    tags: string[];
  }> = notes.map((n) => ({
    id: n.id,
    title: n.title,
    role: n.role,
    noteId: n.id,
    isNote: true,
    tags: parseSandboxTags(n.content),
  }));

  const edges: SandboxGraphEdge[] = [];
  const edgeKeys = new Set<string>();
  const ghostMap = new Map<string, string>();
  const tagSet = new Set<string>();

  for (const note of notes) {
    for (const tag of parseSandboxTags(note.content)) {
      tagSet.add(tag);
    }
    const links = parseSandboxWikilinks(note.content);
    for (const targetTitle of links) {
      const targetKey = targetTitle.toLowerCase();
      const existing = byTitle.get(targetKey);
      let targetId: string;
      if (existing) {
        targetId = existing.id;
      } else if (ghostMap.has(targetKey)) {
        targetId = ghostMap.get(targetKey)!;
      } else {
        targetId = `sandbox-ghost-${ghostMap.size + 1}`;
        ghostMap.set(targetKey, targetId);
        rawNodes.push({
          id: targetId,
          title: targetTitle,
          role: "emergent",
          isNote: false,
          tags: [],
        });
      }
      if (targetId !== note.id) {
        const pairKey = `${note.id}->${targetId}`;
        if (!edgeKeys.has(pairKey)) {
          edgeKeys.add(pairKey);
          edges.push({ from: note.id, to: targetId });
        }
      }
    }
  }

  const total = rawNodes.length;
  const positionedNodes: SandboxGraphNode[] = rawNodes.map((n, idx) => ({
    ...n,
    ...positionForIndex(idx, total, mode, n.role),
  }));

  return {
    nodes: positionedNodes,
    edges,
    allTags: Array.from(tagSet),
  };
}
