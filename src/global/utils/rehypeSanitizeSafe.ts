/**
 * Minimal zero-dependency HAST sanitizer for ReactMarkdown + rehypeRaw,
 * plus code-aware inline Markdown transformation helpers.
 */

interface HastNode {
  type?: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const DANGEROUS_TAGS = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "form",
  "style",
  "link",
  "meta",
  "base",
  "applet",
  "template",
]);

const URL_ATTRS = new Set(["href", "src", "xlinkhref", "xlink:href", "action"]);
const UNSAFE_URL_RE = /^(?:javascript:|vbscript:|data\s*:\s*text\/html)/i;
const FORBIDDEN_ATTRS = new Set(["srcdoc", "formaction"]);

function isSafeUrlValue(raw: unknown): boolean {
  const val = Array.isArray(raw) ? raw.join("") : String(raw ?? "");
  // eslint-disable-next-line no-control-regex
  const normalized = val.replace(/[\u0000-\u0020]+/g, "");
  return !UNSAFE_URL_RE.test(normalized);
}

function sanitizeElementProps(props: Record<string, unknown> | undefined): void {
  if (!props) return;
  for (const key of Object.keys(props)) {
    const lower = key.toLowerCase();
    if (lower.startsWith("on") || FORBIDDEN_ATTRS.has(lower)) {
      delete props[key];
      continue;
    }
    if (URL_ATTRS.has(lower) && !isSafeUrlValue(props[key])) {
      delete props[key];
    }
  }
}

function sanitizeChildren(children: HastNode[] | undefined): HastNode[] {
  if (!Array.isArray(children)) return [];
  const next: HastNode[] = [];
  for (const child of children) {
    if (!child || child.type === "raw") continue;
    if (child.type === "element") {
      const tag = (child.tagName || "").toLowerCase();
      if (!tag || DANGEROUS_TAGS.has(tag)) continue;
      sanitizeElementProps(child.properties);
    }
    if (Array.isArray(child.children)) {
      child.children = sanitizeChildren(child.children);
    }
    next.push(child);
  }
  return next;
}

/** Rehype plugin stripping dangerous elements, inline event handlers, and unsafe URLs. */
export function rehypeSanitizeSafe() {
  return (tree: HastNode) => {
    if (tree && Array.isArray(tree.children)) {
      tree.children = sanitizeChildren(tree.children);
    }
  };
}

/** Escapes special HTML characters inside attribute values. */
export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Escapes special HTML characters inside text nodes. */
export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const CODE_SEGMENT_RE = /(```[\s\S]*?```|`[^`\n]+`)/g;

/** Runs a transform only outside fenced and inline Markdown code spans. */
export function transformMarkdownSyntaxOutsideCode(
  markdown: string,
  transformSegment: (segment: string) => string,
): string {
  if (!markdown) return "";
  return markdown
    .split(CODE_SEGMENT_RE)
    .map((segment, index) => (index % 2 === 1 ? segment : transformSegment(segment)))
    .join("");
}
