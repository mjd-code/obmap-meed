/**
 * Reading-mode renderer with per-heading collapsible sections and symmetric
 * gutter alignment across mobile and desktop viewports.
 */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { MarkdownRenderer } from "@/global/components/MarkdownRenderer";
import type { ResolvedMediaEmbed } from "@/global/components/MarkdownMediaEmbed";
import { EditorFoldableSection } from "@/domains/editor/components/EditorFoldableSection";
import { sliceMarkdownLines } from "@/domains/editor/shared/utils/documentModeUtils";
import { buildHeadingTree, type HeadingNode } from "@/domains/editor/shared/utils/headingTree";
import { cn } from "@/global/utils";

interface FoldableMarkdownProps {
  content: string;
  definitionsMap?: Map<string, string>;
  readOnly?: boolean;
  onSaveFootnote?: (label: string, newText: string) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  onToggleTaskCheckbox?: (taskIndex: number, nextChecked: boolean) => void;
  onRequestEditAtLine?: (line: number, headingId?: string) => void;
  resolveMediaEmbed?: (target: string) => ResolvedMediaEmbed | null;
  className?: string;
}

const PROSE_TYPOGRAPHY_STYLE: CSSProperties = {
  fontFamily: "var(--sidra-font-prose)",
  fontSize: "var(--sidra-prose-size)",
  lineHeight: "var(--sidra-prose-line-height)",
  letterSpacing: "var(--sidra-prose-letter-spacing)",
};

export const FoldableMarkdown = ({
  content,
  definitionsMap,
  readOnly = true,
  onSaveFootnote,
  onWikilinkClick,
  onTagClick,
  onToggleTaskCheckbox,
  onRequestEditAtLine,
  resolveMediaEmbed,
  className,
}: FoldableMarkdownProps) => {
  const lines = useMemo(() => content.split("\n"), [content]);
  const tree = useMemo(() => buildHeadingTree(content), [content]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const idKey = useMemo(() => {
    const ids: string[] = [];
    const walk = (nodes: HeadingNode[]) =>
      nodes.forEach((n) => {
        ids.push(n.id);
        walk(n.children);
      });
    walk(tree);
    return ids.join("|");
  }, [tree]);

  useEffect(() => {
    const valid = new Set(idKey.split("|"));
    setCollapsed((prev) => {
      const next = new Set([...prev].filter((id) => valid.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [idKey]);

  useEffect(() => {
    const handleJumpHeading = (e: Event) => {
      const targetId = (e as CustomEvent<{ line?: number; id?: string }>).detail?.id;
      if (!targetId) return;
      const collectAncestors = (nodes: HeadingNode[], goalId: string, path: string[]): string[] | null => {
        for (const n of nodes) {
          if (n.id === goalId) return path;
          const found = collectAncestors(n.children, goalId, [...path, n.id]);
          if (found) return found;
        }
        return null;
      };
      const ancestors = collectAncestors(tree, targetId, []);
      if (ancestors && ancestors.length > 0) {
        setCollapsed((prev) => {
          const next = new Set(prev);
          ancestors.forEach((aId) => next.delete(aId));
          return next.size === prev.size ? prev : next;
        });
      }
      requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    };
    window.addEventListener("sidra-jump-heading", handleJumpHeading);
    return () => window.removeEventListener("sidra-jump-heading", handleJumpHeading);
  }, [tree]);

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const preamble = useMemo(() => {
    const first = tree[0]?.line ?? lines.length;
    return sliceMarkdownLines(lines, 0, first - 1);
  }, [tree, lines]);

  if (tree.length === 0) {
    return (
      <div
        data-testid="foldable-markdown-root"
        className={cn("w-full min-w-0", className)}
        style={PROSE_TYPOGRAPHY_STYLE}
      >
        <MarkdownRenderer
          content={content}
          definitionsMap={definitionsMap}
          readOnly={readOnly}
          onSaveFootnote={onSaveFootnote}
          onWikilinkClick={onWikilinkClick}
          onTagClick={onTagClick}
          onToggleTaskCheckbox={onToggleTaskCheckbox}
          resolveMediaEmbed={resolveMediaEmbed}
        />
      </div>
    );
  }

  return (
    <div
      data-testid="foldable-markdown-root"
      className={cn("w-full min-w-0", className)}
      style={PROSE_TYPOGRAPHY_STYLE}
    >
      {preamble && (
        <MarkdownRenderer
          content={preamble}
          definitionsMap={definitionsMap}
          readOnly={readOnly}
          onSaveFootnote={onSaveFootnote}
          onWikilinkClick={onWikilinkClick}
          onTagClick={onTagClick}
          onToggleTaskCheckbox={onToggleTaskCheckbox}
          resolveMediaEmbed={resolveMediaEmbed}
        />
      )}
      {tree.map((node) => (
        <EditorFoldableSection
          key={node.id}
          node={node}
          fullContent={content}
          lines={lines}
          collapsed={collapsed}
          toggle={toggle}
          definitionsMap={definitionsMap}
          readOnly={readOnly}
          onSaveFootnote={onSaveFootnote}
          onWikilinkClick={onWikilinkClick}
          onTagClick={onTagClick}
          onToggleTaskCheckbox={onToggleTaskCheckbox}
          onRequestEditAtLine={onRequestEditAtLine}
          resolveMediaEmbed={resolveMediaEmbed}
        />
      ))}
    </div>
  );
};
