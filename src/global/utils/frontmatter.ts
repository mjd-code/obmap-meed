/**
 * Pure YAML frontmatter parsing, normalization & serialization helpers shared across
 * Editor, Workspace, and Global template utilities (zero `@codemirror/state` or domain coupling).
 */

import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import type {
  FrontmatterProperty,
  FrontmatterPropertyType,
} from "@/global/types/editor.types";

export type ListLayout = "block" | "inline";

/** Keys with dedicated behaviour in the vault. */
export const RESERVED_KEYS = ["tags", "aliases", "cssclasses"] as const;
export type ReservedKey = (typeof RESERVED_KEYS)[number];

export const isReservedKey = (key: string): key is ReservedKey =>
  (RESERVED_KEYS as readonly string[]).includes(key.toLowerCase());

/** Reserved keys always behave as multi-value lists. */
export const reservedType = (key: string): FrontmatterPropertyType | null => {
  const k = key.toLowerCase();
  if (k === "tags") return "tags";
  if (k === "aliases" || k === "cssclasses") return "list";
  return null;
};

/** `#Status/In Progress` -> `Status/In-Progress` */
export function normalizeTag(raw: string, separator: "-" | "_" = "-"): string {
  return raw
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, separator)
    .replace(/[^\w\-/_]/g, "")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/+|\/+$/g, "");
}

/** Split a nested tag into its path segments. */
export const tagSegments = (tag: string): string[] =>
  tag.split("/").filter(Boolean);

export const toStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map((v) => String(v))
    : value
      ? [String(value)]
      : [];

export const coerceValue = (
  value: unknown,
  type: FrontmatterPropertyType,
): unknown => {
  switch (type) {
    case "tags":
    case "list":
      return toStringList(value);
    case "checkbox":
      return Boolean(value);
    case "number": {
      const n = Number(Array.isArray(value) ? value[0] : value);
      return Number.isFinite(n) ? n : 0;
    }
    default: {
      const v = Array.isArray(value) ? value[0] : value;
      return v === null || v === undefined ? "" : String(v);
    }
  }
};

const scalarToYaml = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "";
  return stringifyYaml(value, { lineWidth: 0 }).trimEnd();
};

const formatListItem = (item: string): string =>
  /[:@#`[\]{}"'&*!|>%?]/.test(item) ? scalarToYaml(item) : item;

/** Serialize ordered properties into a YAML frontmatter block (no fences). */
export function propertiesToYaml(
  properties: FrontmatterProperty[],
  listLayout: ListLayout = "block",
): string {
  const lines: string[] = [];

  properties.forEach((property) => {
    const key = property.key.trim();
    if (!key) return;

    const isList =
      property.type === "tags" ||
      property.type === "list" ||
      Array.isArray(property.value);
    if (isList) {
      const items = toStringList(property.value);
      if (items.length === 0) {
        lines.push(`${key}: ${listLayout === "inline" ? "[]" : ""}`.trimEnd());
        return;
      }
      if (listLayout === "inline") {
        lines.push(`${key}: [${items.map(formatListItem).join(", ")}]`);
      } else {
        lines.push(`${key}:`);
        items.forEach((item) => lines.push(`  - ${formatListItem(item)}`));
      }
      return;
    }

    lines.push(`${key}: ${scalarToYaml(property.value)}`.trimEnd());
  });

  return lines.join("\n");
}

/** Detect which list layout an existing YAML block uses. */
export function detectListLayout(raw: string): ListLayout {
  if (/^\s*-\s+/m.test(raw)) return "block";
  if (/:\s*\[/.test(raw)) return "inline";
  return "block";
}

export interface FrontmatterInfo {
  /** Raw YAML block without the --- fences. */
  raw: string;
  /** Character range of the whole block including fences (null when absent). */
  range: { from: number; to: number } | null;
  properties: FrontmatterProperty[];
  error: string | null;
}

const EMPTY: FrontmatterInfo = {
  raw: "",
  range: null,
  properties: [],
  error: null,
};

function inferType(value: unknown): FrontmatterPropertyType {
  if (typeof value === "boolean") return "checkbox";
  if (typeof value === "number") return "number";
  if (Array.isArray(value)) return "list";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value))
    return "date";
  return "text";
}

export function parseFrontmatter(doc: string): FrontmatterInfo {
  if (!doc.startsWith("---")) return EMPTY;
  const end = doc.indexOf("\n---", 3);
  if (end === -1) return EMPTY;

  const raw = doc.slice(doc.indexOf("\n") + 1, end);
  const closing = doc.indexOf("\n", end + 1);
  const to = closing === -1 ? doc.length : closing;

  try {
    const parsed = (parseYaml(raw) ?? {}) as Record<string, unknown>;
    const properties: FrontmatterProperty[] = Object.entries(parsed).map(
      ([key, value]) => ({
        key,
        value,
        type: reservedType(key) ?? inferType(value),
      }),
    );
    return { raw, range: { from: 0, to }, properties, error: null };
  } catch (e) {
    return {
      raw,
      range: { from: 0, to },
      properties: [],
      error: (e as Error).message,
    };
  }
}

/** Split a document into its frontmatter block and the body below it. */
export function splitDocument(doc: string): {
  info: FrontmatterInfo;
  body: string;
} {
  const info = parseFrontmatter(doc);
  const body = info.range ? doc.slice(info.range.to).replace(/^\n/, "") : doc;
  return { info, body };
}

/** Replace the frontmatter block with a raw YAML string, keeping the body. */
export function writeRawFrontmatter(doc: string, yaml: string): string {
  const { body } = splitDocument(doc);
  const trimmed = yaml.trim();
  if (!trimmed) return body;
  return `---\n${trimmed}\n---\n${body}`;
}

/** Replace the body of a document, keeping its frontmatter block intact. */
export function replaceBody(doc: string, body: string): string {
  const info = parseFrontmatter(doc);
  if (!info.range || !info.raw.trim()) return body;
  return `---\n${info.raw.trim()}\n---\n${body}`;
}

/** Serialize properties back into a document, leaving the body untouched. */
export function writeFrontmatter(
  doc: string,
  properties: FrontmatterProperty[],
  listLayout: ListLayout = "block",
): string {
  const { body } = splitDocument(doc);
  const yaml = propertiesToYaml(properties, listLayout);
  if (!yaml.trim()) return body;
  return `---\n${yaml}\n---\n${body}`;
}

export function countWords(text: string): number {
  const body = text.replace(/^---[\s\S]*?\n---/, "");
  const words = body.trim().match(/[\p{L}\p{N}'’-]+/gu);
  return words ? words.length : 0;
}
