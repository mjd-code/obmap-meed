import React, { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeRaw from "rehype-raw";
import { Link } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/global/ui/tooltip";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import { normalizePublicHandle } from "@/domains/community/shared/utils/reservedSlugs";
import { cn } from "@/global/utils";
import {
  escapeHtmlAttr,
  escapeHtmlText,
  rehypeSanitizeSafe,
  transformMarkdownSyntaxOutsideCode,
} from "@/global/utils/rehypeSanitizeSafe";
import { slugifyHeading } from "@/domains/community/shared/utils/markdownTocExtractor";
import { Lock, FileText } from "lucide-react";
import { InteractiveTable } from "@/domains/editor/components/EditorInteractiveTable";
import { extractTableDataFromHastNode } from "@/domains/editor/shared/utils/tableParser";

function extractPlainText(children: React.ReactNode): string {
  if (typeof children === "string" || typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(extractPlainText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(children)) {
    return extractPlainText(children.props.children);
  }
  return "";
}

interface PublicMarkdownReaderProps {
  content: string;
  username: string;
  vaultSlug: string;
  publishedSlugMap: Map<string, string>; // Map: slug -> title
  className?: string;
}

const PUBLIC_PROSE_STYLE: React.CSSProperties = {
  fontFamily: "var(--sidra-font-prose)",
  fontSize: "var(--sidra-prose-size)",
  lineHeight: "var(--sidra-prose-line-height)",
  letterSpacing: "var(--sidra-prose-letter-spacing)",
  maxWidth: "var(--sidra-prose-max-width)",
};

const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g;
const FOOTNOTE_REF_RE = /\[\^([a-zA-Z0-9_\u4e00-\u9fa5-]+)\](?!:)/g;
const FEDERATED_REF_RE = /^@?[a-z0-9_-]+\/[a-z0-9_-]+\/.+/i;

export const PublicMarkdownReader: React.FC<PublicMarkdownReaderProps> = ({
  content,
  username,
  vaultSlug,
  publishedSlugMap,
  className,
}) => {
  const processedMarkdown = useMemo(() => {
    if (!content) return "";
    return transformMarkdownSyntaxOutsideCode(content, (segment) => {
      const withWikilinks = segment.replace(WIKILINK_RE, (_m, raw: string, alias?: string) => {
        const rawTarget = raw.trim();
        const cleanAlias = alias?.trim() || "";
        const label = cleanAlias || rawTarget;
        return `<a href="#sidra-wikilink" data-wikilink-target="${escapeHtmlAttr(rawTarget)}" data-wikilink-alias="${escapeHtmlAttr(cleanAlias)}">${escapeHtmlText(label)}</a>`;
      });
      return withWikilinks.replace(FOOTNOTE_REF_RE, (_m, label: string) => {
        return `<sup data-footnote-label="${escapeHtmlAttr(label)}">[${escapeHtmlText(label)}]</sup>`;
      });
    });
  }, [content]);

  const headingCounts = new Map<string, number>();
  const nextHeadingId = (children: React.ReactNode): string => {
    const base = slugifyHeading(extractPlainText(children));
    const seen = headingCounts.get(base) ?? 0;
    headingCounts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen + 1}`;
  };

  return (
    <div
      style={PUBLIC_PROSE_STYLE}
      className={cn("prose max-w-none break-words leading-relaxed", className)}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        rehypePlugins={[rehypeRaw, rehypeSanitizeSafe]}
        components={{
          h1: ({ children, ...props }) => (
            <h1 id={nextHeadingId(children)} {...props}>
              {children}
            </h1>
          ),
          h2: ({ children, ...props }) => (
            <h2 id={nextHeadingId(children)} {...props}>
              {children}
            </h2>
          ),
          h3: ({ children, ...props }) => (
            <h3 id={nextHeadingId(children)} {...props}>
              {children}
            </h3>
          ),
          p: ({ children, ...props }) => (
            <p {...props} className="break-words">
              {children}
            </p>
          ),
          a: ({ node, href, children, ...props }) => {
            const nodeProps = (node as { properties?: Record<string, unknown> } | undefined)?.properties;
            const wikilinkTarget =
              (nodeProps?.dataWikilinkTarget as string | undefined) ||
              (props as Record<string, string | undefined>)["data-wikilink-target"];

            if (wikilinkTarget) {
              const alias =
                (nodeProps?.dataWikilinkAlias as string | undefined) ||
                (props as Record<string, string | undefined>)["data-wikilink-alias"] ||
                "";

              if (FEDERATED_REF_RE.test(wikilinkTarget)) {
                const fedPath = wikilinkTarget.replace(/^@/, "");
                return (
                  <Link
                    to={`/${fedPath}`}
                    className="inline-flex items-center gap-1 font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary transition-colors px-1 py-0.5 rounded hover:bg-primary/10"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    <span>{alias || wikilinkTarget}</span>
                  </Link>
                );
              }

              const targetSlug = PublicReaderService.slugify(wikilinkTarget);
              const isPublished = publishedSlugMap.has(targetSlug);
              const displayText = alias || publishedSlugMap.get(targetSlug) || wikilinkTarget;

              if (isPublished) {
                return (
                  <Link
                    to={`/${normalizePublicHandle(username)}/${vaultSlug}/${targetSlug}`}
                    className="inline-flex items-center gap-1 font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary transition-colors px-1 py-0.5 rounded hover:bg-primary/10"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    <span>{displayText}</span>
                  </Link>
                );
              }

              return (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex items-center gap-1 text-muted-foreground/80 border-b border-dashed border-muted-foreground/50 cursor-not-allowed select-none px-1 py-0.5 rounded bg-muted/40 text-sm">
                      <Lock className="w-3 h-3 shrink-0 opacity-60" />
                      <span>{displayText}</span>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    className="text-xs bg-popover text-popover-foreground border border-border shadow-md"
                  >
                    Catatan ini belum dipublikasikan oleh penulis
                  </TooltipContent>
                </Tooltip>
              );
            }

            return (
              <a href={href} {...props} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          sup: ({ children, ...props }) => (
            <sup
              {...props}
              className="inline-flex items-center justify-center align-baseline relative -top-[0.32em] h-[1.25em] text-[0.72em] leading-none font-mono font-semibold text-primary px-1 mx-0.5 rounded bg-primary/10 select-none"
            >
              {children}
            </sup>
          ),
          table: ({ node, children, ...props }) => {
            const extractedData = extractTableDataFromHastNode(node);

            if (extractedData) {
              return <InteractiveTable tableData={extractedData} readOnly={true} />;
            }

            return (
              <div className="my-4 w-full max-w-full overflow-x-auto rounded-lg border border-border/60">
                <table {...props} className="w-full min-w-full border-collapse text-left">
                  {children}
                </table>
              </div>
            );
          },
          th: ({ children, ...props }) => (
            <th
              {...props}
              className="border-b border-border/60 bg-muted/30 px-3.5 py-2 font-semibold text-foreground text-xs whitespace-nowrap"
            >
              {children}
            </th>
          ),
          td: ({ children, ...props }) => (
            <td
              {...props}
              className="border-b border-border/20 px-3.5 py-2 text-foreground/90 text-xs"
            >
              {children}
            </td>
          ),
        }}
      >
        {processedMarkdown}
      </ReactMarkdown>
    </div>
  );
};
