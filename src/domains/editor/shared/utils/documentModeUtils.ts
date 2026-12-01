import { splitDocument, replaceBody } from "@/domains/editor/shared/utils/frontmatterField";
import type { EditorMode } from "@/domains/editor/shared/utils/editor.types";

/**
 * Returns true if the note body (excluding YAML frontmatter) has any non-whitespace content.
 * Used for Smart Default: notes with text open in Reading Mode; brand-new empty notes open in Edit Mode.
 */
export function hasDocumentBodyText(markdown: string): boolean {
  const { body } = splitDocument(markdown || "");
  return body.trim().length > 0;
}

/**
 * Smart Default view-mode resolver:
 * 1. Read-only study preview always forces 'reading'.
 * 2. Brand-new / empty notes (empty body even if YAML exists) default to 'live' editing mode
 *    unless the user explicitly selected 'source' on that tab.
 * 3. Non-empty notes follow the per-tab Scope C mode (`leafMode`) if set, otherwise Scope A
 *    `defaultViewMode` (default 'reading').
 */
export function resolveInitialDocumentMode(params: {
  leafMode?: EditorMode;
  defaultViewMode: EditorMode;
  content: string;
  readOnlyPreview?: boolean;
}): EditorMode {
  if (params.readOnlyPreview) return "reading";
  const hasText = hasDocumentBodyText(params.content);
  if (!hasText) {
    if (params.leafMode === "source") return "source";
    return "live";
  }
  if (params.leafMode) return params.leafMode;
  return params.defaultViewMode ?? "reading";
}

/** Standard ~220 WPM reading time estimate (minimum 1 minute for non-empty text). */
export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 220));
}

const TASK_LINE_RE = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\](?:\s|$).*)$/;

/**
 * Counts GFM task checkboxes outside YAML frontmatter and fenced code blocks.
 * If `beforeLine` (0-based within `body`) is provided, only counts lines `< beforeLine`.
 */
export function countMarkdownTasks(markdownBody: string, beforeLine?: number): number {
  const lines = markdownBody.split(/\r?\n/);
  const limit = beforeLine !== undefined ? Math.min(beforeLine, lines.length) : lines.length;
  let count = 0;
  let inFence = false;
  let fenceChar = "";

  for (let i = 0; i < limit; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*(```+|~~~+)/);
    if (fence) {
      if (!inFence) {
        inFence = true;
        fenceChar = fence[1][0];
      } else if (fence[1][0] === fenceChar) {
        inFence = false;
      }
      continue;
    }
    if (!inFence && TASK_LINE_RE.test(line)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Losslessly toggles the `taskIndex`-th GFM task checkbox (`- [ ]` <-> `- [x]`)
 * inside the Markdown body while preserving YAML frontmatter and skipping fenced code blocks.
 */
export function toggleMarkdownTaskAtIndex(
  fullMarkdown: string,
  taskIndex: number,
  nextChecked?: boolean,
): string {
  if (taskIndex < 0) return fullMarkdown;
  const { body } = splitDocument(fullMarkdown);
  const lines = body.split(/\r?\n/);
  let currentIdx = 0;
  let inFence = false;
  let fenceChar = "";
  let changed = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*(```+|~~~+)/);
    if (fence) {
      if (!inFence) {
        inFence = true;
        fenceChar = fence[1][0];
      } else if (fence[1][0] === fenceChar) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;
    const match = line.match(TASK_LINE_RE);
    if (!match) continue;

    if (currentIdx === taskIndex) {
      const wasChecked = match[2].toLowerCase() === "x";
      const targetChecked = nextChecked !== undefined ? nextChecked : !wasChecked;
      lines[i] = `${match[1]}${targetChecked ? "x" : " "}${match[3]}`;
      changed = true;
      break;
    }
    currentIdx += 1;
  }

  if (!changed) return fullMarkdown;
  return replaceBody(fullMarkdown, lines.join("\n"));
}

/** Slices a contiguous inclusive line range `[from, to]` and trims surrounding whitespace. */
export function sliceMarkdownLines(lines: string[], from: number, to: number): string {
  if (to < from) return "";
  return lines
    .slice(from, to + 1)
    .join("\n")
    .trim();
}
