/**
 * Resolves Hover Preview Card data for `[[wikilinks]]`, cross-vault `[[@handle/vault/note]]`,
 * and `[^footnotes]` (`editor.md` AC-5, Wave 3A).
 */

import { splitDocument } from "@/domains/editor/shared/utils/frontmatterField";

export interface WikilinkHoverPreview {
  kind: "wikilink";
  target: string;
  title: string;
  excerpt: string;
  tags: string[];
  found: boolean;
  isCrossVault: boolean;
  headingAnchor: string | null;
}

export interface FootnoteHoverPreview {
  kind: "footnote";
  label: string;
  text: string;
  found: boolean;
}

export type EditorHoverPreviewData = WikilinkHoverPreview | FootnoteHoverPreview;

export interface HoverPreviewNodeLike {
  id: string;
  name: string;
  content?: string;
  tags?: string[];
  type?: string;
}

function normalizeLookup(raw: string): string {
  return raw.trim().toLowerCase().replace(/\.md$/i, "");
}

function buildExcerpt(content: string | undefined, headingAnchor: string | null): string {
  if (!content) return "";
  const { body } = splitDocument(content);
  let slice = body.trim();
  if (headingAnchor) {
    const escaped = headingAnchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = slice.match(new RegExp(`^#{1,6}\\s+${escaped}\\s*$`, "im"));
    if (m && m.index !== undefined) {
      slice = slice.slice(m.index).trim();
    }
  }
  const cleaned = slice
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= 200) return cleaned;
  return `${cleaned.slice(0, 197).trimEnd()}...`;
}

export function resolveWikilinkPreview(
  rawTarget: string,
  nodes: HoverPreviewNodeLike[],
): WikilinkHoverPreview {
  const trimmed = rawTarget.trim();
  const hashIdx = trimmed.indexOf("#");
  const baseTarget = hashIdx >= 0 ? trimmed.slice(0, hashIdx).trim() : trimmed;
  const headingAnchor = hashIdx >= 0 ? trimmed.slice(hashIdx + 1).trim() || null : null;

  if (baseTarget.startsWith("@")) {
    return {
      kind: "wikilink",
      target: trimmed,
      title: baseTarget,
      excerpt: headingAnchor ? `Section #${headingAnchor}` : baseTarget,
      tags: [],
      found: true,
      isCrossVault: true,
      headingAnchor,
    };
  }

  const normalized = normalizeLookup(baseTarget);
  const match = nodes.find((n) => {
    if (n.type === "folder") return false;
    const candidate = normalizeLookup(n.name);
    const idNorm = normalizeLookup(n.id);
    return candidate === normalized || idNorm === normalized || candidate.endsWith(`/${normalized}`);
  });

  return {
    kind: "wikilink",
    target: trimmed,
    title: match?.name || baseTarget,
    excerpt: match ? buildExcerpt(match.content, headingAnchor) : "",
    tags: match?.tags?.slice(0, 4) ?? [],
    found: Boolean(match),
    isCrossVault: false,
    headingAnchor,
  };
}

export function resolveFootnotePreview(
  label: string,
  definitionsMap: Map<string, string>,
): FootnoteHoverPreview {
  const cleanLabel = label.trim();
  const text = definitionsMap.get(cleanLabel)?.trim() ?? "";
  return {
    kind: "footnote",
    label: cleanLabel,
    text,
    found: Boolean(text),
  };
}
