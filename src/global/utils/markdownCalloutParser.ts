import React from "react";

const CALLOUT_LINE_RE = /^\s*\[!([a-zA-Z0-9_-]+)\]([+-])?(?:\s+([^\n]*))?/;

export interface ParsedCalloutMeta {
  type: string;
  foldMode: "+" | "-" | null;
  title: string;
  bodyChildren: React.ReactNode;
}

function getLeadingText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(getLeadingText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return getLeadingText(node.props.children);
  }
  return "";
}

function stripCalloutMarkerFromNode(node: React.ReactNode): {
  stripped: boolean;
  remainder: React.ReactNode;
} {
  if (typeof node === "string") {
    const m = node.match(CALLOUT_LINE_RE);
    if (!m) return { stripped: false, remainder: node };
    const after = node.slice(m[0].length).replace(/^\n/, "");
    return { stripped: true, remainder: after };
  }
  if (Array.isArray(node)) {
    const out: React.ReactNode[] = [];
    let stripped = false;
    for (const item of node) {
      if (!stripped) {
        const res = stripCalloutMarkerFromNode(item);
        if (res.stripped) {
          stripped = true;
          if (res.remainder) out.push(res.remainder);
          continue;
        }
      }
      out.push(item);
    }
    return { stripped, remainder: out };
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    const res = stripCalloutMarkerFromNode(node.props.children);
    if (!res.stripped) return { stripped: false, remainder: node };
    const childArray = React.Children.toArray(res.remainder).filter((c) => c !== "");
    if (childArray.length === 0 && node.type === "p") {
      return { stripped: true, remainder: null };
    }
    return { stripped: true, remainder: React.cloneElement(node, undefined, res.remainder) };
  }
  return { stripped: false, remainder: node };
}

/** Parses Obsidian / GitHub callout syntax (`> [!type]+/- Title`) from blockquote children. */
export function tryParseCallout(children: React.ReactNode): ParsedCalloutMeta | null {
  const childArray = React.Children.toArray(children);
  const firstMeaningful = childArray.find((c) => typeof c !== "string" || c.trim().length > 0);
  if (!firstMeaningful) return null;
  const firstLine = getLeadingText(firstMeaningful).split(/\r?\n/)[0] ?? "";
  const match = firstLine.match(CALLOUT_LINE_RE);
  if (!match) return null;

  const type = match[1].toLowerCase();
  const foldMode = (match[2] as "+" | "-" | undefined) ?? null;
  const title = match[3]?.trim() || type.replace(/-/g, " ");
  const strippedFirst = stripCalloutMarkerFromNode(firstMeaningful);
  const firstIdx = childArray.indexOf(firstMeaningful);
  const nextBody = childArray
    .map((c, i) => (i === firstIdx ? strippedFirst.remainder : c))
    .filter((c) => c !== null && c !== undefined);

  return { type, foldMode, title, bodyChildren: nextBody };
}
