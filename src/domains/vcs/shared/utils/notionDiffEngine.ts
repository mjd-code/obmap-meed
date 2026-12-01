import type { VcsDiffStats } from "@/domains/vcs/shared/utils/vcs.types";

export interface YamlPropertyDiff {
  key: string;
  before: string | null;
  after: string | null;
  status: "added" | "removed" | "changed" | "unchanged";
}

export interface TableCellDiff {
  before: string;
  after: string;
  changed: boolean;
}

export interface TableRowDiff {
  rowIndex: number;
  keyLabel: string;
  status: "added" | "removed" | "modified" | "unchanged";
  cells: TableCellDiff[];
}

export interface MarkdownTableDiff {
  tableIndex: number;
  headers: string[];
  rows: TableRowDiff[];
  hasChanges: boolean;
}

export interface ProseTokenDiff {
  type: "equal" | "added" | "removed";
  text: string;
}

export interface ProseParagraphDiff {
  index: number;
  status: "unchanged" | "added" | "removed" | "modified";
  tokens: ProseTokenDiff[];
}

export interface NotionNoteDiff {
  yamlChanges: YamlPropertyDiff[];
  tables: MarkdownTableDiff[];
  paragraphs: ProseParagraphDiff[];
  hasAnyChanges: boolean;
  stats: VcsDiffStats;
  summary: string;
}

function splitFrontmatterAndBody(markdown: string): { yamlRaw: string; body: string } {
  const normalized = (markdown ?? "").replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/);
  if (!match) {
    return { yamlRaw: "", body: normalized };
  }
  return { yamlRaw: match[1], body: match[2] };
}

function parseSimpleYamlMap(yamlRaw: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!yamlRaw.trim()) return map;
  for (const line of yamlRaw.split("\n")) {
    const m = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (m) {
      map.set(m[1].trim(), m[2].trim());
    }
  }
  return map;
}

function diffYamlProperties(beforeYaml: string, afterYaml: string): YamlPropertyDiff[] {
  const beforeMap = parseSimpleYamlMap(beforeYaml);
  const afterMap = parseSimpleYamlMap(afterYaml);
  const allKeys = Array.from(new Set([...beforeMap.keys(), ...afterMap.keys()]));
  const result: YamlPropertyDiff[] = [];

  for (const key of allKeys) {
    const b = beforeMap.has(key) ? beforeMap.get(key)! : null;
    const a = afterMap.has(key) ? afterMap.get(key)! : null;
    if (b === null && a !== null) {
      result.push({ key, before: null, after: a, status: "added" });
    } else if (b !== null && a === null) {
      result.push({ key, before: b, after: null, status: "removed" });
    } else if (b !== a) {
      result.push({ key, before: b, after: a, status: "changed" });
    }
  }
  return result;
}

interface ParsedMarkdownTable {
  headers: string[];
  rows: string[][];
}

function isTableRowLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("|") && trimmed.endsWith("|") && trimmed.length > 2;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!isTableRowLine(trimmed)) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function extractTablesAndProse(body: string): {
  tables: ParsedMarkdownTable[];
  proseParagraphs: string[];
} {
  const lines = body.split("\n");
  const tables: ParsedMarkdownTable[] = [];
  const proseLines: string[] = [];

  let i = 0;
  while (i < lines.length) {
    if (
      i + 1 < lines.length &&
      isTableRowLine(lines[i]) &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(lines[i]);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableRowLine(lines[i])) {
        const rawCells = splitTableRow(lines[i]);
        const padded = headers.map((_, colIdx) => rawCells[colIdx] ?? "");
        rows.push(padded);
        i++;
      }
      tables.push({ headers, rows });
      proseLines.push("");
      continue;
    }
    proseLines.push(lines[i]);
    i++;
  }

  const proseParagraphs = proseLines
    .join("\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return { tables, proseParagraphs };
}

function diffSingleTable(
  tableIndex: number,
  beforeTable?: ParsedMarkdownTable,
  afterTable?: ParsedMarkdownTable,
): MarkdownTableDiff {
  const headers = afterTable?.headers ?? beforeTable?.headers ?? [];
  const beforeRows = beforeTable?.rows ?? [];
  const afterRows = afterTable?.rows ?? [];

  const beforeByKey = new Map<string, string[]>();
  beforeRows.forEach((row, idx) => {
    const key = row[0]?.trim() ? `${row[0].trim()}::${idx}` : `row::${idx}`;
    beforeByKey.set(key, row);
  });

  // Match rows primarily by first column value (like database row key), falling back to index
  const usedBeforeIdx = new Set<number>();
  const rowDiffs: TableRowDiff[] = [];

  afterRows.forEach((afterRow, afterIdx) => {
    const firstKey = afterRow[0]?.trim().toLowerCase() ?? "";
    let matchIdx = -1;
    if (firstKey) {
      matchIdx = beforeRows.findIndex(
        (bRow, bIdx) => !usedBeforeIdx.has(bIdx) && (bRow[0]?.trim().toLowerCase() ?? "") === firstKey,
      );
    }
    if (matchIdx === -1 && afterIdx < beforeRows.length && !usedBeforeIdx.has(afterIdx)) {
      const candidate = beforeRows[afterIdx];
      const candidateKey = candidate[0]?.trim().toLowerCase() ?? "";
      const hasSharedCell = afterRow.some((cell, ci) => cell.trim() && cell.trim() === (candidate[ci]?.trim() ?? ""));
      if (!firstKey || !candidateKey || hasSharedCell) {
        matchIdx = afterIdx;
      }
    }

    if (matchIdx === -1) {
      rowDiffs.push({
        rowIndex: afterIdx,
        keyLabel: afterRow[0] || `Row ${afterIdx + 1}`,
        status: "added",
        cells: headers.map((_, colIdx) => ({
          before: "",
          after: afterRow[colIdx] ?? "",
          changed: true,
        })),
      });
    } else {
      usedBeforeIdx.add(matchIdx);
      const beforeRow = beforeRows[matchIdx];
      const cells: TableCellDiff[] = headers.map((_, colIdx) => {
        const bVal = beforeRow[colIdx] ?? "";
        const aVal = afterRow[colIdx] ?? "";
        return { before: bVal, after: aVal, changed: bVal !== aVal };
      });
      const modified = cells.some((c) => c.changed);
      rowDiffs.push({
        rowIndex: afterIdx,
        keyLabel: afterRow[0] || beforeRow[0] || `Row ${afterIdx + 1}`,
        status: modified ? "modified" : "unchanged",
        cells,
      });
    }
  });

  beforeRows.forEach((beforeRow, bIdx) => {
    if (usedBeforeIdx.has(bIdx)) return;
    rowDiffs.push({
      rowIndex: rowDiffs.length,
      keyLabel: beforeRow[0] || `Row ${bIdx + 1}`,
      status: "removed",
      cells: headers.map((_, colIdx) => ({
        before: beforeRow[colIdx] ?? "",
        after: "",
        changed: true,
      })),
    });
  });

  return {
    tableIndex,
    headers,
    rows: rowDiffs,
    hasChanges: rowDiffs.some((r) => r.status !== "unchanged"),
  };
}

/** Word-level LCS diff with whitespace preservation for smooth Notion-style inline highlights. */
export function diffWords(beforeText: string, afterText: string): ProseTokenDiff[] {
  if (beforeText === afterText) {
    return beforeText ? [{ type: "equal", text: beforeText }] : [];
  }
  const aTokens = beforeText.match(/\S+|\s+/g) ?? [];
  const bTokens = afterText.match(/\S+|\s+/g) ?? [];

  // Guard against extreme token lengths to stay fast & non-blocking
  if (aTokens.length * bTokens.length > 90_000) {
    const fallback: ProseTokenDiff[] = [];
    if (beforeText) fallback.push({ type: "removed", text: beforeText });
    if (afterText) fallback.push({ type: "added", text: afterText });
    return fallback;
  }

  const m = aTokens.length;
  const n = bTokens.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (aTokens[i] === bTokens[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: ProseTokenDiff[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (aTokens[i] === bTokens[j]) {
      raw.push({ type: "equal", text: aTokens[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: "removed", text: aTokens[i] });
      i++;
    } else {
      raw.push({ type: "added", text: bTokens[j] });
      j++;
    }
  }
  while (i < m) raw.push({ type: "removed", text: aTokens[i++] });
  while (j < n) raw.push({ type: "added", text: bTokens[j++] });

  // Coalesce adjacent tokens of the same type
  const merged: ProseTokenDiff[] = [];
  for (const tok of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === tok.type) {
      prev.text += tok.text;
    } else {
      merged.push({ ...tok });
    }
  }
  return merged;
}

function diffProseParagraphs(beforeParas: string[], afterParas: string[]): ProseParagraphDiff[] {
  const maxLen = Math.max(beforeParas.length, afterParas.length);
  const result: ProseParagraphDiff[] = [];

  for (let idx = 0; idx < maxLen; idx++) {
    const b = beforeParas[idx];
    const a = afterParas[idx];
    if (b === undefined && a !== undefined) {
      result.push({
        index: idx,
        status: "added",
        tokens: [{ type: "added", text: a }],
      });
    } else if (b !== undefined && a === undefined) {
      result.push({
        index: idx,
        status: "removed",
        tokens: [{ type: "removed", text: b }],
      });
    } else if (b === a) {
      result.push({
        index: idx,
        status: "unchanged",
        tokens: [{ type: "equal", text: a! }],
      });
    } else {
      result.push({
        index: idx,
        status: "modified",
        tokens: diffWords(b!, a!),
      });
    }
  }

  return result;
}

/**
 * Computes a complete Notion-style visual diff between a historical version (`beforeMarkdown`)
 * and a newer/current version (`afterMarkdown`), including YAML frontmatter properties,
 * row-level Markdown table diffs, and word-level prose highlights.
 */
export function computeNotionNoteDiff(
  beforeMarkdown: string,
  afterMarkdown: string,
): NotionNoteDiff {
  const beforeParts = splitFrontmatterAndBody(beforeMarkdown);
  const afterParts = splitFrontmatterAndBody(afterMarkdown);

  const yamlChanges = diffYamlProperties(beforeParts.yamlRaw, afterParts.yamlRaw);
  const beforeContent = extractTablesAndProse(beforeParts.body);
  const afterContent = extractTablesAndProse(afterParts.body);

  const tableCount = Math.max(beforeContent.tables.length, afterContent.tables.length);
  const tables: MarkdownTableDiff[] = [];
  for (let t = 0; t < tableCount; t++) {
    tables.push(diffSingleTable(t, beforeContent.tables[t], afterContent.tables[t]));
  }

  const paragraphs = diffProseParagraphs(
    beforeContent.proseParagraphs,
    afterContent.proseParagraphs,
  );

  const beforeLines = beforeMarkdown.replace(/\r\n/g, "\n").split("\n");
  const afterLines = afterMarkdown.replace(/\r\n/g, "\n").split("\n");
  const beforeSet = new Set(beforeLines);
  const afterSet = new Set(afterLines);
  const linesAdded = afterLines.filter((l) => l.trim() && !beforeSet.has(l)).length;
  const linesRemoved = beforeLines.filter((l) => l.trim() && !afterSet.has(l)).length;
  const tableRowsChanged = tables.reduce(
    (acc, tbl) => acc + tbl.rows.filter((r) => r.status !== "unchanged").length,
    0,
  );

  const stats: VcsDiffStats = {
    addedLines: linesAdded,
    removedLines: linesRemoved,
    propertyChanges: yamlChanges.length,
    tableRowChanges: tableRowsChanged,
  };

  const summaryParts: string[] = [];
  if (linesAdded > 0 || linesRemoved > 0) {
    const lineChunk = [
      linesAdded > 0 ? `+${linesAdded}` : "",
      linesRemoved > 0 ? `-${linesRemoved}` : "",
    ]
      .filter(Boolean)
      .join(" ");
    summaryParts.push(`${lineChunk} lines`);
  }
  if (yamlChanges.length > 0) {
    summaryParts.push(
      `${yamlChanges.length} ${yamlChanges.length === 1 ? "property" : "properties"}`,
    );
  }
  if (tableRowsChanged > 0) {
    summaryParts.push(
      `${tableRowsChanged} table ${tableRowsChanged === 1 ? "row" : "rows"}`,
    );
  }

  const hasAnyChanges =
    yamlChanges.length > 0 ||
    tables.some((t) => t.hasChanges) ||
    paragraphs.some((p) => p.status !== "unchanged");

  return {
    yamlChanges,
    tables,
    paragraphs,
    hasAnyChanges,
    stats,
    summary:
      summaryParts.length > 0
        ? summaryParts.join(" · ")
        : hasAnyChanges
          ? "Edited content"
          : "No differences",
  };
}

export function summarizeNoteDiff(
  beforeMarkdown: string,
  afterMarkdown: string,
): { summary: string; diffStats: VcsDiffStats } {
  const diff = computeNotionNoteDiff(beforeMarkdown, afterMarkdown);
  return { summary: diff.summary, diffStats: diff.stats };
}
