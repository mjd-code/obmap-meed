import React from "react";
import { FootnotePopover } from "@/domains/editor/components/EditorFootnotePopover";

interface EditorTableCellContentProps {
  text: string;
  definitionsMap?: Map<string, string>;
  onSaveFootnote?: (label: string, newText: string) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
}

const TOKEN_RE =
  /(\[\[[^\]|\n]+(?:\|[^\]\n]+)?\]\]|\[\^[a-zA-Z0-9_\u4e00-\u9fa5-]+\]|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*\n]+\*\*|==[^=\n]+==|~~[^~\n]+~~|\*[^*\n]+\*|`[^`\n]+`|(?:^|\s)#[a-zA-Z][\w/-]*)/g;

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

/**
 * Lightweight, O(n) inline Markdown cell renderer for Reading Mode tables.
 * Supports bold, italic, strikethrough, highlight, inline code, external links,
 * clickable wikilinks, tags, and read-first footnote popovers.
 */
export const EditorTableCellContent: React.FC<EditorTableCellContentProps> = ({
  text,
  definitionsMap,
  onSaveFootnote,
  onWikilinkClick,
  onTagClick,
}) => {
  if (!text) return <>{"\u00A0"}</>;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `t_${keyCounter++}`;

    if (token.startsWith("[[") && token.endsWith("]]")) {
      const inner = token.slice(2, -2);
      const [rawTarget, rawAlias] = inner.split("|");
      const target = rawTarget.trim();
      const label = (rawAlias || target).trim();
      parts.push(
        <button
          key={key}
          type="button"
          data-wikilink={target}
          data-target={target}
          onClick={(e) => {
            e.stopPropagation();
            onWikilinkClick?.(target);
          }}
          className="wikilink text-left inline"
        >
          {label}
        </button>,
      );
    } else if (token.startsWith("[^") && token.endsWith("]")) {
      const label = token.slice(2, -1);
      const defText = definitionsMap?.get(label) ?? "";
      parts.push(
        <FootnotePopover
          key={key}
          label={label}
          initialText={defText}
          readOnly
          onSave={onSaveFootnote ? (next) => onSaveFootnote(label, next) : undefined}
        >
          <sup
            data-footnote-label={label}
            className="inline-flex items-center justify-center align-baseline relative -top-[0.25em] h-[1.2em] text-[0.75em] leading-none font-mono font-semibold text-primary px-1 mx-0.5 rounded bg-primary/10 hover:bg-primary/20 cursor-pointer select-none"
          >
            [{label}]
          </sup>
        </FootnotePopover>,
      );
    } else if (token.startsWith("[") && token.includes("](") && token.endsWith(")")) {
      const sep = token.indexOf("](");
      const label = token.slice(1, sep);
      const url = token.slice(sep + 2, -1);
      if (isSafeHttpUrl(url)) {
        parts.push(
          <a
            key={key}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-primary underline underline-offset-2 hover:text-accent"
          >
            {label}
          </a>,
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={key} className="font-semibold text-foreground">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("==") && token.endsWith("==")) {
      parts.push(<mark key={key} className="sidra-mark">{token.slice(2, -2)}</mark>);
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      parts.push(<del key={key} className="opacity-70">{token.slice(2, -2)}</del>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code key={key} className="bg-muted px-1 py-0.5 rounded font-mono sidra-text-2xs">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.trimStart().startsWith("#")) {
      const lead = token.slice(0, token.indexOf("#"));
      const tag = token.slice(token.indexOf("#") + 1);
      if (lead) parts.push(lead);
      parts.push(
        <button
          key={key}
          type="button"
          data-tag={tag}
          onClick={(e) => {
            e.stopPropagation();
            onTagClick?.(tag);
          }}
          className="hashtag inline"
        >
          #{tag}
        </button>,
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <>{parts}</>;
};
