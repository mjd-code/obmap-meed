import { TableColumn, TableData, ColumnAlignment } from "@/domains/editor/shared/utils/tableTypes";

interface HastNode {
  type?: string;
  tagName?: string;
  value?: string;
  properties?: {
    align?: string;
    href?: string;
    dataTarget?: string;
    dataTag?: string;
    dataFootnoteLabel?: string;
    [key: string]: unknown;
  };
  children?: HastNode[];
}

/**
 * Extracts text from ReactMarkdown HAST nodes while preserving inline Markdown
 * constructs (`**bold**`, `*em*`, `` `code` ``, `==mark==`, `[a](url)`, `[[wikilinks]]`, `#tags`, `[^fn]`).
 */
function extractNodeText(node: HastNode | null | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.value || "";
  const inner = Array.isArray(node.children) ? node.children.map(extractNodeText).join("") : "";
  if (node.type !== "element") return inner;

  const props = node.properties ?? {};
  const wikilinkTarget = (props.dataTarget ?? props["data-target"]) as string | undefined;
  if (wikilinkTarget) {
    const cleanTarget = String(wikilinkTarget).trim();
    const cleanInner = inner.trim();
    return cleanInner && cleanInner !== cleanTarget ? `[[${cleanTarget}|${cleanInner}]]` : `[[${cleanTarget}]]`;
  }
  const tagVal = (props.dataTag ?? props["data-tag"]) as string | undefined;
  if (tagVal) {
    return `#${String(tagVal).trim()}`;
  }
  const fnLabel = (props.dataFootnoteLabel ?? props["data-footnote-label"]) as string | undefined;
  if (fnLabel) {
    return `[^${String(fnLabel).trim()}]`;
  }

  switch (node.tagName) {
    case "strong":
    case "b":
      return `**${inner}**`;
    case "em":
    case "i":
      return `*${inner}*`;
    case "del":
    case "s":
      return `~~${inner}~~`;
    case "code":
      return `\`${inner}\``;
    case "mark":
      return `==${inner}==`;
    case "a": {
      const href = typeof props.href === "string" ? props.href.trim() : "";
      return href ? `[${inner}](${href})` : inner;
    }
    case "br":
      return " ";
    default:
      return inner;
  }
}

/**
 * Mengekstrak data tabel (TableData) dari HAST AST node (react-markdown / rehype)
 */
export function extractTableDataFromHastNode(node: HastNode | null | undefined): TableData | null {
  if (!node || node.type !== "element" || node.tagName !== "table") {
    return null;
  }

  const getNodeText = (n: HastNode | null | undefined): string => extractNodeText(n);

  try {
    const theadNode = node.children?.find(
      (c) => c.type === "element" && c.tagName === "thead"
    );
    const tbodyNode = node.children?.find(
      (c) => c.type === "element" && c.tagName === "tbody"
    );

    // Cari baris header di thead atau tr pertama
    const headerTr = theadNode?.children?.find(
      (c) => c.type === "element" && c.tagName === "tr"
    );

    const thNodes =
      headerTr?.children?.filter(
        (c) => c.type === "element" && (c.tagName === "th" || c.tagName === "td")
      ) || [];

    if (thNodes.length === 0) {
      return null;
    }

    const columns: TableColumn[] = thNodes.map((th, idx) => {
      const rawAlign = th.properties?.align || "";
      let alignment: ColumnAlignment = "default";
      if (rawAlign === "center") alignment = "center";
      else if (rawAlign === "right") alignment = "right";
      else if (rawAlign === "left") alignment = "left";

      return {
        id: `col_${idx}_${Date.now()}`,
        name: getNodeText(th).trim(),
        alignment,
      };
    });

    // Ambil data baris dari tbody
    const rows: string[][] = [];
    const bodyTrs =
      tbodyNode?.children?.filter(
        (c) => c.type === "element" && c.tagName === "tr"
      ) || [];

    for (const tr of bodyTrs) {
      const tdNodes =
        tr.children?.filter(
          (c) => c.type === "element" && (c.tagName === "td" || c.tagName === "th")
        ) || [];

      const rowCells = columns.map((_, cIdx) => {
        const td = tdNodes[cIdx];
        return td ? getNodeText(td).trim() : "";
      });

      rows.push(rowCells);
    }

    return { columns, rows };
  } catch {
    return null;
  }
}


/**
 * Splits a Markdown table row into trimmed cell strings while respecting
 * escaped pipes (`\|`), inline code spans (`` `a|b` ``), and wikilink aliases (`[[note|alias]]`).
 */
export function splitMarkdownTableRow(rawLine: string): string[] {
  let line = rawLine.trim();
  if (line.startsWith("|")) line = line.slice(1);
  if (line.endsWith("|") && !line.endsWith("\\|")) line = line.slice(0, -1);

  const cells: string[] = [];
  let buf = "";
  let inCode = false;
  let wikiDepth = 0;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const next = line[i + 1];

    if (ch === "\\" && next === "|") {
      buf += "|";
      i += 1;
      continue;
    }
    if (ch === "`") {
      inCode = !inCode;
      buf += ch;
      continue;
    }
    if (!inCode) {
      if (ch === "[" && next === "[") {
        wikiDepth += 1;
        buf += "[[";
        i += 1;
        continue;
      }
      if (ch === "]" && next === "]" && wikiDepth > 0) {
        wikiDepth -= 1;
        buf += "]]";
        i += 1;
        continue;
      }
      if (ch === "|" && wikiDepth === 0) {
        cells.push(buf.trim());
        buf = "";
        continue;
      }
    }
    buf += ch;
  }
  cells.push(buf.trim());
  return cells;
}

/** Strips inline Markdown & wikilink syntax to plain visible cell text for width/sort/search calculations. */
export function stripMarkdownCellSyntax(raw: string): string {
  return raw
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, t, a) => (a || t || "").trim())
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~=]/g, "")
    .trim();
}

/**
 * Computes compact, content-aware minimum widths (`88..180px`) used in Obsidian-style
 * automatic column sizing (`table-auto`), preventing narrow columns from breaking words
 * while letting normal 2-4 column tables fit cleanly without unnecessary scrollbars.
 */
export function computeAutoColumnMinWidths(data: TableData): number[] {
  return data.columns.map((col, cIdx) => {
    const headerLen = stripMarkdownCellSyntax(col.name).length;
    const lengths = data.rows.map((r) => stripMarkdownCellSyntax(r[cIdx] || "").length);
    const maxCellLen = lengths.length > 0 ? Math.max(...lengths) : 0;

    if (maxCellLen <= 8 && headerLen <= 12) {
      return Math.max(84, Math.min(120, Math.round(headerLen * 7.5 + 48)));
    }
    if (maxCellLen <= 24) {
      return Math.max(108, Math.min(165, Math.round(Math.max(headerLen, maxCellLen) * 6.5 + 40)));
    }
    return Math.max(140, Math.min(190, Math.round(headerLen * 7 + 56)));
  });
}

/**
 * Computes content-aware pixel column widths (92px..340px) used as initial baseline
 * when switching from Automatic to Manual column sizing.
 */
export function computeSmartColumnWidths(data: TableData): number[] {
  return data.columns.map((col, cIdx) => {
    if (typeof col.width === "number" && col.width >= 60) {
      return col.width;
    }
    const headerLen = stripMarkdownCellSyntax(col.name).length;
    const cellLengths = data.rows
      .map((row) => stripMarkdownCellSyntax(row[cIdx] || "").length)
      .sort((a, b) => a - b);

    const p90Index = cellLengths.length > 0 ? Math.floor((cellLengths.length - 1) * 0.9) : 0;
    const representativeCellLen = cellLengths[p90Index] ?? 0;

    const headerNeed = Math.round(headerLen * 8.2 + 58);
    const cellNeed = Math.round(representativeCellLen * 7.2 + 32);

    return Math.min(340, Math.max(92, headerNeed, cellNeed));
  });
}

/** Serializes TableData to RFC-4180 CSV or TSV string. */
export function tableDataToCsv(data: TableData, delimiter: "," | "\t" = ","): string {
  const escapeCell = (val: string) => {
    const clean = val ?? "";
    if (clean.includes(delimiter) || clean.includes('"') || clean.includes("\n")) {
      return `"${clean.replace(/"/g, '""')}"`;
    }
    return clean;
  };
  const headerLine = data.columns.map((c) => escapeCell(c.name)).join(delimiter);
  const rowLines = data.rows.map((r) =>
    data.columns.map((_, idx) => escapeCell(r[idx] ?? "")).join(delimiter),
  );
  return [headerLine, ...rowLines].join("\n");
}

/**
 * Mengurai string blok Markdown Table menjadi struktur TableData
 */
export function parseMarkdownTable(markdown: string): TableData | null {
  const lines = markdown
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|") && line.endsWith("|"));

  if (lines.length < 2) return null;

  // 1. Ekstrak header
  const rawHeaders = splitMarkdownTableRow(lines[0]);

  // 2. Ekstrak delimiter perataan (:---, :---:, ---:)
  const rawDelimiters = splitMarkdownTableRow(lines[1]);

  if (rawHeaders.length === 0 || rawDelimiters.length !== rawHeaders.length) {
    return null;
  }

  const columns: TableColumn[] = rawHeaders.map((header, index) => {
    const delim = rawDelimiters[index] || "";
    let alignment: ColumnAlignment = "default";
    const starts = delim.startsWith(":");
    const ends = delim.endsWith(":");

    if (starts && ends) alignment = "center";
    else if (starts) alignment = "left";
    else if (ends) alignment = "right";

    return {
      id: `col_${index}`,
      name: header,
      alignment,
    };
  });

  // 3. Ekstrak baris-baris data
  const rows: string[][] = [];
  for (let i = 2; i < lines.length; i++) {
    const rawCells = splitMarkdownTableRow(lines[i]);
    const rowCells = columns.map((_, colIdx) => rawCells[colIdx] ?? "");
    rows.push(rowCells);
  }

  return { columns, rows };
}

/**
 * Mengubah kembali TableData menjadi string Markdown Table GFM yang rapi
 */
export function stringifyMarkdownTable(data: TableData): string {
  if (data.columns.length === 0) return "";

  const colWidths = data.columns.map((col, cIdx) => {
    let max = Math.max(col.name.length, 3);
    for (const row of data.rows) {
      if (row[cIdx] && row[cIdx].length > max) {
        max = row[cIdx].length;
      }
    }
    return max;
  });

  const header = `| ${data.columns
    .map((col, i) => col.name.padEnd(colWidths[i], " "))
    .join(" | ")} |`;

  const delimiter = `| ${data.columns
    .map((col, i) => {
      const len = colWidths[i];
      if (col.alignment === "center") return `:${"-".repeat(Math.max(len - 2, 1))}:`;
      if (col.alignment === "right") return `${"-".repeat(Math.max(len - 1, 2))}:`;
      if (col.alignment === "left") return `:${"-".repeat(Math.max(len - 1, 2))}`;
      return "-".repeat(len);
    })
    .join(" | ")} |`;

  const rows = data.rows.map((row) => {
    return `| ${data.columns
      .map((_, cIdx) => {
        const val = row[cIdx] || "";
        return val.padEnd(colWidths[cIdx], " ");
      })
      .join(" | ")} |`;
  });

  return [header, delimiter, ...rows].join("\n");
}

