import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeRaw from "rehype-raw";
import { cn } from "@/global/utils";
import { InteractiveTable } from "@/domains/editor/components/EditorInteractiveTable";
import { extractTableDataFromHastNode } from "@/domains/editor/shared/utils/tableParser";
import { FootnotePopover } from "@/domains/editor/components/EditorFootnotePopover";
import { MarkdownCodeBlock } from "@/global/components/MarkdownCodeBlock";
import { MarkdownCallout } from "@/global/components/MarkdownCallout";
import { tryParseCallout } from "@/global/utils/markdownCalloutParser";
import {
  MarkdownMediaEmbed,
  type ResolvedMediaEmbed,
} from "@/global/components/MarkdownMediaEmbed";
import { preprocessInlineMarkdownSyntax } from "@/global/utils/markdownInlinePreprocessor";
import { rehypeSanitizeSafe } from "@/global/utils/rehypeSanitizeSafe";
import {
  parseFootnotes,
  extractTextContent,
} from "@/domains/editor/shared/utils/footnoteParser";

interface MarkdownRendererProps {
  content: string;
  definitionsMap?: Map<string, string>;
  readOnly?: boolean;
  onSaveFootnote?: (label: string, newText: string) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  onToggleTaskCheckbox?: (taskIndex: number, nextChecked: boolean) => void;
  resolveMediaEmbed?: (target: string) => ResolvedMediaEmbed | null;
  className?: string;
}

export const MarkdownRenderer = ({
  content,
  definitionsMap,
  readOnly = true,
  onSaveFootnote,
  onWikilinkClick,
  onTagClick,
  onToggleTaskCheckbox,
  resolveMediaEmbed,
  className,
}: MarkdownRendererProps) => {
  const processedWithFootnotes = preprocessInlineMarkdownSyntax(content);

  const handleClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;

    if (target.classList.contains("wikilink")) {
      e.preventDefault();
      const linkTarget = target.getAttribute("data-target");
      if (linkTarget && onWikilinkClick) {
        onWikilinkClick(linkTarget);
      }
    }

    if (target.classList.contains("hashtag")) {
      e.preventDefault();
      const tag = target.getAttribute("data-tag");
      if (tag && onTagClick) {
        onTagClick(tag);
      }
    }
  };

  let taskCounter = 0;

  return (
    <div
      className={cn("prose max-w-none break-words", className)}
      onClick={handleClick}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        rehypePlugins={[rehypeRaw, rehypeSanitizeSafe]}
        components={{
          table: ({ node, children, ...props }) => {
            const extractedData = node ? extractTableDataFromHastNode(node) : null;

            if (extractedData && extractedData.columns.length > 0) {
              return (
                <InteractiveTable
                  tableData={extractedData}
                  readOnly={true}
                  definitionsMap={definitionsMap}
                  onSaveFootnote={onSaveFootnote}
                  onWikilinkClick={onWikilinkClick}
                  onTagClick={onTagClick}
                  className="w-full"
                />
              );
            }

            return (
              <div className="w-full max-w-full my-3 overflow-x-auto">
                <table {...props} className="w-full min-w-full border-collapse text-left text-sm">
                  {children}
                </table>
              </div>
            );
          },
          input: ({ node, ...props }) => {
            if (props.type === "checkbox") {
              const currentIdx = taskCounter++;
              const interactive = Boolean(onToggleTaskCheckbox);
              return (
                <input
                  {...props}
                  disabled={!interactive}
                  onChange={
                    interactive
                      ? (e) => onToggleTaskCheckbox?.(currentIdx, e.target.checked)
                      : undefined
                  }
                  className={cn(
                    "mr-2 h-4 w-4 align-middle rounded border-border accent-primary",
                    interactive ? "cursor-pointer" : "cursor-default",
                  )}
                />
              );
            }
            return <input {...props} />;
          },
          li: ({ children, ...props }) => (
            <li
              {...props}
              className="has-[input[type=checkbox]:checked]:line-through has-[input[type=checkbox]:checked]:text-muted-foreground/75"
            >
              {children}
            </li>
          ),
          p: ({ node, children, ...props }) => (
            <p {...props} className="break-words">
              {children}
            </p>
          ),
          blockquote: ({ children, ...props }) => {
            const callout = tryParseCallout(children);
            if (callout) {
              return <MarkdownCallout meta={callout} />;
            }
            return <blockquote {...props}>{children}</blockquote>;
          },
          span: ({ node, children, ...props }) => {
            const embedTarget =
              (node?.properties?.dataMediaEmbed as string | undefined) ||
              (props as Record<string, string | undefined>)["data-media-embed"];
            if (embedTarget) {
              return (
                <MarkdownMediaEmbed
                  target={embedTarget}
                  resolved={resolveMediaEmbed?.(embedTarget) ?? null}
                  onWikilinkClick={onWikilinkClick}
                />
              );
            }
            return <span {...props}>{children}</span>;
          },
          section: ({ node, children, ...props }) => {
            if (props["data-footnotes"]) {
              return null;
            }
            return <section {...props}>{children}</section>;
          },
          sup: ({ node, children, ...props }) => {
            const labelFromProp =
              (node?.properties?.dataFootnoteLabel as string) || props["data-footnote-label"];
            const rawLabel =
              labelFromProp ||
              extractTextContent(children).replace(/[^\w-]/g, "") ||
              "1";

            const defText =
              definitionsMap?.get(rawLabel) ??
              parseFootnotes(content).definitions.find((d) => d.label === rawLabel)?.text ??
              "";

            return (
              <FootnotePopover
                label={rawLabel}
                initialText={defText}
                readOnly={readOnly}
                onSave={onSaveFootnote ? (newText) => onSaveFootnote(rawLabel, newText) : undefined}
                onJumpToSection={() => {
                  window.dispatchEvent(
                    new CustomEvent("jump-to-citation-section", { detail: { label: rawLabel } }),
                  );
                }}
              >
                <sup
                  {...props}
                  id={`fnref-${rawLabel}`}
                  className="inline-flex items-center justify-center align-baseline relative -top-[0.32em] h-[1.25em] text-[0.72em] leading-none font-mono font-semibold text-primary px-1 py-0 mx-0.5 rounded bg-primary/10 hover:bg-primary/20 transition-colors cursor-pointer select-none"
                >
                  [{rawLabel}]
                </sup>
              </FootnotePopover>
            );
          },
          a: ({ href, children, ...props }) => {
            if (props["data-footnote-backref"]) {
              return (
                <a
                  href={href}
                  {...props}
                  className="inline-block ml-1 text-primary hover:scale-125 transition-transform font-bold"
                >
                  ↩
                </a>
              );
            }
            return (
              <a href={href} {...props} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          pre: ({ children }) => {
            const firstChild = React.Children.toArray(children)[0];
            let lang = "";
            let rawText = "";
            if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(firstChild)) {
              const cls = firstChild.props.className || "";
              const m = cls.match(/language-([^\s]+)/);
              if (m) lang = m[1];
              rawText = extractTextContent(firstChild.props.children).replace(/\n$/, "");
            } else {
              rawText = extractTextContent(children).replace(/\n$/, "");
            }
            return (
              <MarkdownCodeBlock language={lang} rawText={rawText}>
                {children}
              </MarkdownCodeBlock>
            );
          },
          code: ({ node, className: codeClassName, children, ...props }) => {
            const isBlock = Boolean(
              codeClassName?.includes("language-") ||
                (typeof children === "string" && children.includes("\n")),
            );
            return isBlock ? (
              <code {...props} className={cn("font-mono bg-transparent p-0", codeClassName)}>
                {children}
              </code>
            ) : (
              <code {...props} className="bg-muted/70 px-1.5 py-0.5 rounded text-[0.88em] font-mono">
                {children}
              </code>
            );
          },
        }}
      >
        {processedWithFootnotes}
      </ReactMarkdown>
    </div>
  );
};
