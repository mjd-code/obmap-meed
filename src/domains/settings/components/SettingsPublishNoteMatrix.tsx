import { CheckSquare, Eye, Search, Square } from "lucide-react";
import { cn } from "@/global/utils";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { PublishSafetyGateModal } from "@/domains/collaboration/components/PublishSafetyGateModal";
import { PublishTreeMatrixRow } from "@/domains/settings/components/PublishTreeMatrixRow";
import { usePublishTreeMatrixController } from "@/domains/settings/shared/hooks/usePublishTreeMatrixController";

/** Hierarchical folder + note visibility & format treegrid synced with `.sidra/config.json`. */
export function SettingsPublishNoteMatrix() {
  const c = usePublishTreeMatrixController();

  return (
    <section
      id="published-notes-matrix"
      className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Hierarchical Publish Tree: <span className="text-primary">{c.vaultName}</span>
          </h2>
          <p className="sidra-text-2xs text-muted-foreground">
            Publish whole folders cleanly or configure visibility and format per note.
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            data-testid="matrix-preview-public-btn"
            className="h-7 px-2.5 sidra-text-2xs gap-1"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("sidra-open-public-preview", { detail: { scope: "vault" } }),
              )
            }
          >
            <Eye className="h-3 w-3" /> Preview as Public
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2.5 sidra-text-2xs"
            onClick={() => c.applyBulkPublish(c.noteRows.map((r) => r.id), true)}
            disabled={c.noteRows.length === 0}
          >
            Publish All
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2.5 sidra-text-2xs"
            onClick={() => c.applyBulkPublish(c.noteRows.map((r) => r.id), false)}
            disabled={c.noteRows.length === 0}
          >
            Unpublish All
          </Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "all", label: `All (${c.counts.all})` },
              { id: "published", label: `Published (${c.counts.published})` },
              { id: "unpublished", label: `Draft (${c.counts.unpublished})` },
              { id: "private", label: `Private (${c.counts.private})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => c.setFilter(f.id)}
              className={cn(
                "px-2.5 py-1 rounded-full sidra-text-2xs font-medium border transition-colors whitespace-nowrap",
                c.filter === f.id
                  ? "bg-primary/15 text-primary border-primary/40"
                  : "bg-background text-muted-foreground border-border hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={c.query}
            onChange={(e) => c.setQuery(e.target.value)}
            aria-label="Cari catatan publikasi"
            placeholder="Search folders or notes..."
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
        <button
          type="button"
          onClick={() =>
            c.setSelectedIds((prev) =>
              c.allVisibleSelected
                ? prev.filter((id) => !c.visibleNoteIds.includes(id))
                : Array.from(new Set([...prev, ...c.visibleNoteIds])),
            )
          }
          className="inline-flex items-center gap-2 text-xs font-medium text-foreground hover:text-primary"
        >
          {c.allVisibleSelected ? (
            <CheckSquare className="h-4 w-4 text-primary" />
          ) : (
            <Square className="h-4 w-4 text-muted-foreground" />
          )}
          <span>
            {c.allVisibleSelected ? "Clear Selection" : `Select All (${c.visibleNoteIds.length})`}
          </span>
        </button>

        {c.selectedIds.length > 0 && (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 sidra-text-2xs"
              onClick={() => c.applyBulkPublish(c.selectedIds, true)}
            >
              Bulk Publish ({c.selectedIds.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 sidra-text-2xs"
              onClick={() => c.applyBulkPublish(c.selectedIds, false)}
            >
              Bulk Unpublish ({c.selectedIds.length})
            </Button>
          </div>
        )}
      </div>

      <div
        role="treegrid"
        aria-label="Publish Tree Matrix"
        className="divide-y divide-border/60 rounded-xl border border-border/70 bg-background/50 overflow-hidden"
      >
        {c.visibleRows.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted-foreground">
            No matching folders or notes in this filter.
          </p>
        ) : (
          c.visibleRows.map((row, idx) => (
            <PublishTreeMatrixRow
              key={row.id}
              row={row}
              index={idx}
              checked={c.selectedIds.includes(row.id)}
              onToggleExpand={c.toggleExpand}
              onToggleSelect={(id) =>
                c.setSelectedIds((prev) =>
                  prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                )
              }
              onUpdateOverride={c.updateOverride}
              onRequestPublishFolder={c.requestPublishFolder}
              onUnpublishFolder={(id) => void c.unpublishFolder(id)}
              onKeyDown={c.handleRowKeyDown}
            />
          ))
        )}
      </div>

      <PublishSafetyGateModal
        open={Boolean(c.pendingFolderModal)}
        onOpenChange={(next) => {
          if (!next) c.setPendingFolderModal(null);
        }}
        plan={c.pendingFolderModal?.plan ?? null}
        visibility="public_listed"
        publicFormat={c.publishing.default_lens}
        title={c.pendingFolderModal?.title ?? c.vaultName}
        isPublishing={c.isPublishingFolder}
        onConfirmPublish={() => void c.confirmPublishFolder()}
      />
    </section>
  );
}

export const SettingsPublishTreeMatrix = SettingsPublishNoteMatrix;
