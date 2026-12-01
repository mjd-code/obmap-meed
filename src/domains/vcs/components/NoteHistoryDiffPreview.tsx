import { useMemo, useState } from "react";
import {
  Clock,
  Code2,
  Eye,
  RotateCcw,
  Shield,
  Sparkles,
  Table2,
  User,
  X,
} from "lucide-react";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { DiffViewer } from "@/domains/collaboration/components/CollabDiffViewer";
import { computeNotionNoteDiff } from "@/domains/vcs/shared/utils/notionDiffEngine";
import type { ActiveHistoryPreview } from "@/global/types/domainContracts";

export interface NoteHistoryDiffPreviewProps {
  preview: ActiveHistoryPreview;
  onClose: () => void;
  onRestore: () => Promise<void> | void;
}

/**
 * Inline Notion-style Version Preview & Highlighted Diff canvas rendered inside
 * DocumentWorkbench when inspecting a historical version from Page History.
 */
export function NoteHistoryDiffPreview({
  preview,
  onClose,
  onRestore,
}: NoteHistoryDiffPreviewProps) {
  const [viewMode, setViewMode] = useState<"visual" | "raw">("visual");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const diff = useMemo(
    () => computeNotionNoteDiff(preview.contentBefore, preview.contentCurrent),
    [preview.contentBefore, preview.contentCurrent],
  );

  const formattedTimestamp = useMemo(() => {
    try {
      return new Date(preview.timestamp).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Saved version";
    }
  }, [preview.timestamp]);

  const handleConfirmRestore = async () => {
    setIsRestoring(true);
    try {
      await onRestore();
    } finally {
      setIsRestoring(false);
      setConfirmOpen(false);
    }
  };

  return (
    <div
      data-testid="note-history-diff-preview"
      className="flex-1 min-h-0 flex flex-col bg-background"
    >
      {/* Top Preview Banner */}
      <div className="px-4 py-2.5 border-b border-primary/30 bg-primary/5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>{formattedTimestamp}</span>
          </div>

          {preview.authorType === "ai_agent" ? (
            <Badge className="sidra-text-2xs gap-1 bg-violet-500/15 text-violet-400 border-violet-500/30">
              <Sparkles className="h-2.5 w-2.5" />
              {preview.authorLabel}
            </Badge>
          ) : preview.authorType === "system" ? (
            <Badge variant="outline" className="sidra-text-2xs gap-1">
              <Shield className="h-2.5 w-2.5" />
              {preview.authorLabel}
            </Badge>
          ) : (
            <Badge variant="secondary" className="sidra-text-2xs gap-1">
              <User className="h-2.5 w-2.5" />
              {preview.authorLabel}
            </Badge>
          )}

          {preview.label && (
            <Badge variant="outline" className="sidra-text-2xs">
              {preview.label}
            </Badge>
          )}
          <span className="sidra-text-2xs text-muted-foreground">{diff.summary}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex rounded-md border border-border bg-background p-0.5">
            <button
              type="button"
              data-testid="history-diff-mode-visual"
              onClick={() => setViewMode("visual")}
              className={cn(
                "px-2 py-0.5 rounded sidra-text-2xs font-medium inline-flex items-center gap-1 transition-colors",
                viewMode === "visual"
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Eye className="h-3 w-3" />
              Visual
            </button>
            <button
              type="button"
              data-testid="history-diff-mode-raw"
              onClick={() => setViewMode("raw")}
              className={cn(
                "px-2 py-0.5 rounded sidra-text-2xs font-medium inline-flex items-center gap-1 transition-colors",
                viewMode === "raw"
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Code2 className="h-3 w-3" />
              Raw Diff
            </button>
          </div>

          <Button
            type="button"
            size="sm"
            data-testid="history-restore-version-btn"
            disabled={isRestoring}
            onClick={() => setConfirmOpen(true)}
            className="h-7 px-2.5 text-xs gap-1.5"
          >
            <RotateCcw className="h-3 w-3" />
            Restore this version
          </Button>

          <Button
            type="button"
            size="icon"
            variant="ghost"
            data-testid="history-close-preview-btn"
            onClick={onClose}
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            aria-label="Close version preview"
            title="Close preview"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Main Diff Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="mx-auto max-w-[76ch] space-y-5">
          {viewMode === "raw" ? (
            <DiffViewer
              originalContent={preview.contentBefore}
              modifiedContent={preview.contentCurrent}
              originalLabel={`Selected version (${formattedTimestamp})`}
              modifiedLabel="Current draft"
              yamlChanges={diff.yamlChanges.map((y) => ({
                key: y.key,
                before: y.before ?? "—",
                after: y.after ?? "—",
              }))}
            />
          ) : (
            <div data-testid="history-visual-diff-surface" className="space-y-5">
              {/* YAML Properties Changes */}
              {diff.yamlChanges.length > 0 && (
                <div
                  data-testid="history-yaml-diff-card"
                  className="rounded-lg border border-border bg-card/70 p-3 space-y-2"
                >
                  <p className="sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Properties changed
                  </p>
                  <div className="space-y-1.5">
                    {diff.yamlChanges.map((prop) => (
                      <div
                        key={prop.key}
                        className="flex flex-wrap items-center gap-2 text-xs font-mono"
                      >
                        <span className="text-muted-foreground">{prop.key}:</span>
                        {prop.before !== null && (
                          <del className="rounded bg-destructive/15 text-destructive px-1.5 py-0.5 line-through decoration-destructive/70">
                            {prop.before || "(empty)"}
                          </del>
                        )}
                        {prop.after !== null && (
                          <ins className="rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 no-underline">
                            {prop.after || "(empty)"}
                          </ins>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Row-Level Database / Markdown Table Diffs */}
              {diff.tables.map((tbl) => (
                <div
                  key={tbl.tableIndex}
                  data-testid={`history-table-diff-${tbl.tableIndex}`}
                  className="rounded-lg border border-border overflow-hidden bg-card/60"
                >
                  <div className="px-3 py-1.5 border-b border-border/70 bg-muted/30 flex items-center justify-between">
                    <span className="sidra-text-2xs font-semibold text-muted-foreground inline-flex items-center gap-1.5">
                      <Table2 className="h-3.5 w-3.5 text-primary" />
                      Table Row Changes
                    </span>
                    <Badge variant="outline" className="sidra-text-2xs">
                      {tbl.rows.filter((r) => r.status !== "unchanged").length} row(s) changed
                    </Badge>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-border/70 bg-muted/20">
                          <th className="px-2.5 py-1.5 text-left sidra-text-2xs font-semibold text-muted-foreground w-16">
                            Row
                          </th>
                          {tbl.headers.map((h, i) => (
                            <th
                              key={i}
                              className="px-2.5 py-1.5 text-left font-semibold text-foreground"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {tbl.rows.map((row) => (
                          <tr
                            key={`${row.rowIndex}-${row.status}`}
                            data-table-row-status={row.status}
                            className={cn(
                              row.status === "added" && "bg-emerald-500/10",
                              row.status === "removed" && "bg-destructive/10",
                              row.status === "modified" && "bg-amber-500/8",
                            )}
                          >
                            <td className="px-2.5 py-1.5 sidra-text-2xs font-mono uppercase text-muted-foreground">
                              {row.status === "added"
                                ? "+ Add"
                                : row.status === "removed"
                                  ? "- Del"
                                  : row.status === "modified"
                                    ? "~ Edit"
                                    : "="}
                            </td>
                            {row.cells.map((cell, ci) => (
                              <td key={ci} className="px-2.5 py-1.5 align-top">
                                {row.status === "removed" ? (
                                  <del className="text-destructive line-through">
                                    {cell.before}
                                  </del>
                                ) : row.status === "added" ? (
                                  <ins className="text-emerald-600 dark:text-emerald-400 no-underline font-medium">
                                    {cell.after}
                                  </ins>
                                ) : cell.changed ? (
                                  <div className="flex flex-wrap items-center gap-1">
                                    {cell.before && (
                                      <del className="rounded bg-destructive/15 text-destructive px-1 line-through">
                                        {cell.before}
                                      </del>
                                    )}
                                    {cell.after && (
                                      <ins className="rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-1 no-underline">
                                        {cell.after}
                                      </ins>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-foreground/85">{cell.after}</span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

              {/* Word-Level Highlighted Prose Diff */}
              <div className="space-y-3 leading-relaxed text-sm text-foreground">
                {diff.paragraphs.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">
                    This revision has an empty body.
                  </p>
                ) : (
                  diff.paragraphs.map((para) => (
                    <p
                      key={para.index}
                      data-prose-diff-status={para.status}
                      className={cn(
                        "whitespace-pre-wrap rounded-md px-2 py-1",
                        para.status === "added" && "bg-emerald-500/8 border-l-2 border-emerald-500/60",
                        para.status === "removed" && "bg-destructive/8 border-l-2 border-destructive/60",
                      )}
                    >
                      {para.tokens.map((tok, ti) => {
                        if (tok.type === "added") {
                          return (
                            <ins
                              key={ti}
                              className="rounded-xs bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-0.5 no-underline"
                            >
                              {tok.text}
                            </ins>
                          );
                        }
                        if (tok.type === "removed") {
                          return (
                            <del
                              key={ti}
                              className="rounded-xs bg-destructive/20 text-destructive px-0.5 line-through decoration-destructive/75"
                            >
                              {tok.text}
                            </del>
                          );
                        }
                        return <span key={ti}>{tok.text}</span>;
                      })}
                    </p>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDestructiveDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        variant="warning"
        title="Restore this version?"
        description={`Your current draft of "${preview.nodeName}" will be saved automatically as "Backup before restore" before restoring the version from ${formattedTimestamp}.`}
        confirmLabel="Backup & Restore"
        cancelLabel="Cancel"
        onConfirm={() => void handleConfirmRestore()}
      />
    </div>
  );
}
