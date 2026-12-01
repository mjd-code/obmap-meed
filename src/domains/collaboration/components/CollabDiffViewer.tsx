import React, { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/global/utils";
import { ScrollArea } from "@/global/ui/scroll-area";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";

export interface DiffViewerProps {
  originalContent: string;
  modifiedContent: string;
  originalLabel?: string;
  modifiedLabel?: string;
  yamlChanges?: Array<{ key: string; before: string; after: string }>;
  defaultMode?: "split" | "unified";
  onSafeRestore?: () => void;
  restoreLabel?: string;
  className?: string;
}

interface DiffLine {
  type: "added" | "removed" | "unchanged";
  text: string;
  lineNumber?: number;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  originalContent,
  modifiedContent,
  originalLabel = "Versi Terbit (Basis)",
  modifiedLabel = "Perubahan Terbaru (Draf)",
  yamlChanges = [],
  defaultMode = "split",
  onSafeRestore,
  restoreLabel = "Safe Restore",
  className,
}) => {
  const [viewMode, setViewMode] = useState<"split" | "unified">(defaultMode);

  // Hitung perbedaan baris menggunakan Longest Common Subsequence (LCS) terikat batas memori
  const { originalLines, modifiedLines, unifiedLines, stats } = useMemo(() => {
    const orig = (originalContent || "").split("\n");
    const mod = (modifiedContent || "").split("\n");

    const left: DiffLine[] = [];
    const right: DiffLine[] = [];
    const unified: DiffLine[] = [];
    let additions = 0;
    let deletions = 0;

    if (orig.length * mod.length <= 250_000) {
      const m = orig.length;
      const n = mod.length;
      const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
      for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
          dp[i][j] =
            orig[i] === mod[j]
              ? dp[i + 1][j + 1] + 1
              : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }

      let i = 0;
      let j = 0;
      while (i < m || j < n) {
        if (i < m && j < n && orig[i] === mod[j]) {
          left.push({ type: "unchanged", text: orig[i], lineNumber: i + 1 });
          right.push({ type: "unchanged", text: mod[j], lineNumber: j + 1 });
          unified.push({ type: "unchanged", text: orig[i], lineNumber: j + 1 });
          i++;
          j++;
        } else if (j < n && (i === m || dp[i][j + 1] >= dp[i + 1][j])) {
          left.push({ type: "unchanged", text: "", lineNumber: undefined });
          right.push({ type: "added", text: mod[j], lineNumber: j + 1 });
          unified.push({ type: "added", text: mod[j], lineNumber: j + 1 });
          additions++;
          j++;
        } else {
          left.push({ type: "removed", text: orig[i], lineNumber: i + 1 });
          right.push({ type: "unchanged", text: "", lineNumber: undefined });
          unified.push({ type: "removed", text: orig[i], lineNumber: i + 1 });
          deletions++;
          i++;
        }
      }
    } else {
      const max = Math.max(orig.length, mod.length);
      for (let i = 0; i < max; i++) {
        const o = orig[i];
        const mLine = mod[i];
        if (o === undefined) {
          left.push({ type: "unchanged", text: "", lineNumber: undefined });
          right.push({ type: "added", text: mLine, lineNumber: i + 1 });
          unified.push({ type: "added", text: mLine, lineNumber: i + 1 });
          additions++;
        } else if (mLine === undefined) {
          left.push({ type: "removed", text: o, lineNumber: i + 1 });
          right.push({ type: "unchanged", text: "", lineNumber: undefined });
          unified.push({ type: "removed", text: o, lineNumber: i + 1 });
          deletions++;
        } else if (o !== mLine) {
          left.push({ type: "removed", text: o, lineNumber: i + 1 });
          right.push({ type: "added", text: mLine, lineNumber: i + 1 });
          unified.push({ type: "removed", text: o, lineNumber: i + 1 });
          unified.push({ type: "added", text: mLine, lineNumber: i + 1 });
          deletions++;
          additions++;
        } else {
          left.push({ type: "unchanged", text: o, lineNumber: i + 1 });
          right.push({ type: "unchanged", text: mLine, lineNumber: i + 1 });
          unified.push({ type: "unchanged", text: o, lineNumber: i + 1 });
        }
      }
    }

    return {
      originalLines: left,
      modifiedLines: right,
      unifiedLines: unified,
      stats: { additions, deletions },
    };
  }, [originalContent, modifiedContent]);

  return (
    <div
      data-testid="collab-diff-viewer"
      className={cn(
        "flex flex-col border border-border rounded-lg bg-background text-sm font-mono overflow-hidden",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-border bg-muted/40">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">
            Visual Diff
          </span>
          <Badge variant="outline" className="text-success border-success/30">
            +{stats.additions} Baris
          </Badge>
          <Badge variant="outline" className="text-danger border-danger/30">
            -{stats.deletions} Baris
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-md border border-border bg-background p-0.5 font-sans">
            <button
              type="button"
              data-testid="diff-mode-split"
              aria-pressed={viewMode === "split"}
              onClick={() => setViewMode("split")}
              className={cn(
                "px-2 py-0.5 rounded sidra-text-2xs font-medium transition-colors",
                viewMode === "split" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Side-by-Side
            </button>
            <button
              type="button"
              data-testid="diff-mode-unified"
              aria-pressed={viewMode === "unified"}
              onClick={() => setViewMode("unified")}
              className={cn(
                "px-2 py-0.5 rounded sidra-text-2xs font-medium transition-colors",
                viewMode === "unified" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              Unified
            </button>
          </div>
          {onSafeRestore && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="diff-safe-restore-btn"
              onClick={onSafeRestore}
              className="h-6 px-2 sidra-text-2xs gap-1 font-sans"
            >
              <RotateCcw className="h-3 w-3" /> {restoreLabel}
            </Button>
          )}
        </div>
      </div>

      {yamlChanges.length > 0 && (
        <div
          data-testid="diff-yaml-changes"
          className="flex flex-wrap gap-1.5 px-3 py-2 border-b border-border/70 bg-muted/20 sidra-text-2xs"
        >
          {yamlChanges.map((y) => (
            <span
              key={y.key}
              className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5"
            >
              <span className="text-muted-foreground">{y.key}:</span>
              <span className="line-through text-danger">{y.before}</span>
              <span className="text-success font-semibold">{y.after}</span>
            </span>
          ))}
        </div>
      )}

      {viewMode === "unified" ? (
        <ScrollArea data-testid="diff-unified-view" className="min-h-[220px] max-h-[420px] p-2">
          {unifiedLines.map((line, idx) => (
            <div
              key={`uni-${idx}`}
              className={cn(
                "flex items-start gap-2 px-1.5 py-0.5 rounded leading-relaxed text-xs",
                line.type === "added" && "bg-success/15 text-success",
                line.type === "removed" && "bg-danger/15 text-danger",
              )}
            >
              <span className="select-none text-muted-foreground/40 w-6 text-right shrink-0">
                {line.lineNumber ?? ""}
              </span>
              <span className="select-none w-3 text-center shrink-0" aria-hidden="true">
                {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
              </span>
              <span className="whitespace-pre-wrap break-words flex-1 min-w-0">
                {line.text || "\u00A0"}
              </span>
            </div>
          ))}
        </ScrollArea>
      ) : (
        <div
          data-testid="diff-split-view"
          className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border flex-1 min-h-[240px] max-h-[460px]"
        >
          {[
            { key: "orig", label: originalLabel, lines: originalLines, markType: "removed" as const, sign: "-", cls: "bg-danger/15 text-danger" },
            { key: "mod", label: modifiedLabel, lines: modifiedLines, markType: "added" as const, sign: "+", cls: "bg-success/15 text-success" },
          ].map((col) => (
            <div key={col.key} className="flex flex-col min-w-0">
              <div className="px-3 py-1.5 text-xs font-semibold bg-muted/60 text-muted-foreground border-b border-border font-sans">
                {col.label}
              </div>
              <ScrollArea className="flex-1 p-2">
                {col.lines.map((line, idx) => (
                  <div
                    key={`${col.key}-${idx}`}
                    className={cn(
                      "flex items-start gap-2 px-1 py-0.5 rounded leading-relaxed text-xs",
                      line.type === col.markType && col.cls,
                    )}
                  >
                    <span className="select-none text-muted-foreground/40 w-6 text-right shrink-0">
                      {line.lineNumber ?? ""}
                    </span>
                    <span className="select-none w-3 text-center shrink-0" aria-hidden="true">
                      {line.type === col.markType ? col.sign : " "}
                    </span>
                    <span className="whitespace-pre-wrap break-words flex-1 min-w-0">
                      {line.text || "\u00A0"}
                    </span>
                  </div>
                ))}
              </ScrollArea>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
