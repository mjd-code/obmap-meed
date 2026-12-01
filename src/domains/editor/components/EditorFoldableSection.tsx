import { useMemo } from "react";
import { ChevronRight, Link2, PenLine } from "lucide-react";
import { toast } from "sonner";
import { MarkdownRenderer } from "@/global/components/MarkdownRenderer";
import type { ResolvedMediaEmbed } from "@/global/components/MarkdownMediaEmbed";
import type { HeadingNode } from "@/domains/editor/shared/utils/headingTree";
import { countMarkdownTasks, sliceMarkdownLines } from "@/domains/editor/shared/utils/documentModeUtils";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

const HEADING_TYPOGRAPHY: Record<number, string> = {
  1: "text-[1.75em] font-bold tracking-tight leading-[1.25]",
  2: "text-[1.38em] font-bold tracking-tight leading-[1.3]",
  3: "text-[1.18em] font-semibold tracking-tight leading-[1.35]",
  4: "text-[1.05em] font-semibold leading-[1.4]",
  5: "text-[0.95em] font-semibold text-foreground/90 leading-[1.4]",
  6: "text-[0.85em] font-semibold uppercase tracking-wider text-muted-foreground leading-[1.4]",
};

const HEADING_MARGIN: Record<number, string> = {
  1: "mt-6 mb-2.5",
  2: "mt-5 mb-2",
  3: "mt-4 mb-1.5",
  4: "mt-3 mb-1",
  5: "mt-2.5 mb-1",
  6: "mt-2 mb-0.5",
};

const CHEVRON_ALIGN_CLASS: Record<number, string> = {
  1: "pt-[4px]",
  2: "pt-[3px]",
  3: "pt-[2px]",
  4: "pt-[1.5px]",
  5: "pt-[1px]",
  6: "pt-0",
};

export interface EditorFoldableSectionProps {
  node: HeadingNode;
  fullContent: string;
  lines: string[];
  collapsed: Set<string>;
  toggle: (id: string) => void;
  definitionsMap?: Map<string, string>;
  readOnly?: boolean;
  onSaveFootnote?: (label: string, newText: string) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  onToggleTaskCheckbox?: (taskIndex: number, nextChecked: boolean) => void;
  onRequestEditAtLine?: (line: number, headingId?: string) => void;
  resolveMediaEmbed?: (target: string) => ResolvedMediaEmbed | null;
}

export const EditorFoldableSection = ({
  node,
  fullContent,
  lines,
  collapsed,
  toggle,
  definitionsMap,
  readOnly = true,
  onSaveFootnote,
  onWikilinkClick,
  onTagClick,
  onToggleTaskCheckbox,
  onRequestEditAtLine,
  resolveMediaEmbed,
}: EditorFoldableSectionProps) => {
  const { t } = useTranslation();
  const isCollapsed = collapsed.has(node.id);
  const firstChildLine = node.children[0]?.line ?? node.endLine + 1;
  const ownStartLine = node.line + 1;
  const own = sliceMarkdownLines(lines, ownStartLine, firstChildLine - 1);
  const Tag = `h${node.level}` as "h1";

  const taskOffset = useMemo(
    () => (onToggleTaskCheckbox ? countMarkdownTasks(fullContent, ownStartLine) : 0),
    [fullContent, onToggleTaskCheckbox, ownStartLine],
  );

  return (
    <section className="scroll-mt-16 min-w-0">
      <div className={cn("group flex items-start lg:-ml-6 select-none", HEADING_MARGIN[node.level])}>
        <div
          className={cn(
            "w-7 lg:w-6 -ml-1 lg:ml-0 shrink-0 flex items-center justify-center select-none",
            CHEVRON_ALIGN_CLASS[node.level],
          )}
        >
          <button
            type="button"
            onClick={() => toggle(node.id)}
            aria-expanded={!isCollapsed}
            aria-label={
              isCollapsed
                ? t("editor.expandSection", { label: node.label })
                : t("editor.collapseSection", { label: node.label })
            }
            className={cn(
              "inline-flex items-center justify-center w-6 h-6 sm:w-5 sm:h-5 rounded-[4px] cursor-pointer transition-colors duration-150",
              "hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              isCollapsed
                ? "text-foreground opacity-100"
                : "text-muted-foreground/65 opacity-75 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity",
            )}
          >
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 stroke-[2] transition-transform duration-200 ease-out",
                !isCollapsed && "rotate-90 text-muted-foreground/80",
              )}
            />
          </button>
        </div>

        <Tag
          id={node.id}
          data-heading-id={node.id}
          data-heading-line={node.line + 1}
          className={cn(
            "flex-1 !m-0 !p-0 text-foreground flex items-baseline flex-wrap gap-x-1.5 select-text",
            HEADING_TYPOGRAPHY[node.level],
          )}
        >
          <span>{node.label}</span>
          {isCollapsed && (
            <button
              type="button"
              onClick={() => toggle(node.id)}
              aria-label={t("editor.expandSection", { label: node.label })}
              className="inline-flex items-baseline bg-transparent border-0 p-0 m-0 ml-1 text-muted-foreground/70 hover:text-foreground cursor-pointer select-none font-mono sidra-text-sm tracking-wider transition-colors focus:outline-none"
            >
              ...
            </button>
          )}
          <span className="inline-flex items-center gap-0.5 ml-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity align-middle">
            {onRequestEditAtLine && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestEditAtLine(node.line + 1, node.id);
                }}
                aria-label={t("editor.editSection")}
                title={t("editor.editSection")}
                className="p-1 rounded text-muted-foreground/70 hover:text-primary hover:bg-muted/50 transition-colors cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void navigator.clipboard?.writeText(`#${node.id}`).catch(() => {});
                toast.success(t("editor.toastSectionLinkCopied"));
              }}
              aria-label={t("editor.copySectionLink")}
              title={t("editor.copySectionLink")}
              className="p-1 rounded text-muted-foreground/70 hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
          </span>
        </Tag>
      </div>

      {!isCollapsed && (
        <div className="w-full min-w-0">
          {own && (
            <MarkdownRenderer
              content={own}
              definitionsMap={definitionsMap}
              readOnly={readOnly}
              onSaveFootnote={onSaveFootnote}
              onWikilinkClick={onWikilinkClick}
              onTagClick={onTagClick}
              onToggleTaskCheckbox={
                onToggleTaskCheckbox
                  ? (localIdx, nextChecked) => onToggleTaskCheckbox(taskOffset + localIdx, nextChecked)
                  : undefined
              }
              resolveMediaEmbed={resolveMediaEmbed}
            />
          )}
          {node.children.map((child) => (
            <EditorFoldableSection
              key={child.id}
              node={child}
              fullContent={fullContent}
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
      )}
    </section>
  );
};
