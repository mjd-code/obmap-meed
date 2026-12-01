import {
  escapeHtmlAttr,
  escapeHtmlText,
  transformMarkdownSyntaxOutsideCode,
} from "@/global/utils/rehypeSanitizeSafe";

/**
 * Preprocesses inline Obsidian/Sidra Markdown extensions (`![[media]]`, `[[wikilink]]`,
 * `==highlight==`, `#tag`, and `[^footnote]`) outside fenced and inline code spans.
 */
export function preprocessInlineMarkdownSyntax(content: string): string {
  return transformMarkdownSyntaxOutsideCode(content, (segment) => {
    const withEmbeds = segment.replace(
      /!\[\[([^\]|\n]+)(?:\|([^\]]+))?\]\]/g,
      (_match, target: string) =>
        `<span class="media-embed" data-media-embed="${escapeHtmlAttr(target.trim())}"></span>`,
    );

    const withWikilinks = withEmbeds.replace(
      /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
      (_match, target: string, alias?: string) => {
        const displayText = alias || target;
        return `<span class="wikilink" data-target="${escapeHtmlAttr(target.trim())}">${escapeHtmlText(displayText)}</span>`;
      },
    );

    const withHighlights = withWikilinks
      .split(/(<[^>]+>)/g)
      .map((part, idx) =>
        idx % 2 === 1
          ? part
          : part.replace(/==([^=\n]+)==/g, (_m, inner: string) => `<mark class="sidra-mark">${inner}</mark>`),
      )
      .join("");

    const withTags = withHighlights
      .split(/(<[^>]+>)/g)
      .map((part, idx) =>
        idx % 2 === 1
          ? part
          : part.replace(/(^|[\s(])#([a-zA-Z][\w-]*)/g, (match, prefix: string, tag: string) => {
              if (/^(?:(?=[0-9a-f]*[0-9])[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(tag)) {
                return match;
              }
              return `${prefix}<span class="hashtag" data-tag="${escapeHtmlAttr(tag)}">#${escapeHtmlText(tag)}</span>`;
            }),
      )
      .join("");

    return withTags.replace(
      /\[\^([a-zA-Z0-9_\u4e00-\u9fa5-]+)\](?!:)/g,
      (_match, label: string) => {
        return `<sup class="footnote-ref" data-footnote-label="${escapeHtmlAttr(label)}">[${escapeHtmlText(label)}]</sup>`;
      },
    );
  });
}
