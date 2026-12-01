import { useState } from "react";
import {
  BookmarkPlus,
  Clock,
  Cloud,
  FileText,
  HardDrive,
  Loader2,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { ScrollArea } from "@/global/ui/scroll-area";
import {
  useNoteHistoryController,
  type UnifiedNoteRevisionItem,
} from "@/domains/vcs/shared/hooks/useNoteHistoryController";

function formatShortTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "--:--";
  }
}

function AuthorBadge({ item }: { item: UnifiedNoteRevisionItem }) {
  if (item.authorType === "ai_agent") {
    return (
      <span
        data-author-type="ai_agent"
        className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 text-violet-400 px-1.5 py-0.5 sidra-text-2xs font-medium"
      >
        <Sparkles className="h-2.5 w-2.5" />
        {item.authorLabel}
      </span>
    );
  }
  if (item.authorType === "system") {
    return (
      <span
        data-author-type="system"
        className="inline-flex items-center gap-1 rounded-full bg-muted text-muted-foreground px-1.5 py-0.5 sidra-text-2xs font-medium"
      >
        <Shield className="h-2.5 w-2.5" />
        {item.authorLabel}
      </span>
    );
  }
  return (
    <span
      data-author-type="user"
      className="inline-flex items-center gap-1 sidra-text-2xs text-muted-foreground font-medium truncate"
    >
      <User className="h-2.5 w-2.5 shrink-0" />
      <span className="truncate">{item.authorLabel}</span>
    </span>
  );
}

/**
 * Notion-style Page History Timeline (`This Note` scope inside the Right Sidebar dock).
 * Clicking any revision opens the inline Visual Highlighted Diff Preview in the center editor.
 */
export function NoteHistoryTimelinePanel() {
  const c = useNoteHistoryController();
  const [checkpointLabel, setCheckpointLabel] = useState("");
  const [showLabelInput, setShowLabelInput] = useState(false);

  if (!c.activeNode) {
    return (
      <div className="p-4 text-center space-y-2 text-xs text-muted-foreground">
        <FileText className="h-6 w-6 mx-auto opacity-40" />
        <p>Open a note to browse its version history.</p>
      </div>
    );
  }

  const handleSaveCheckpoint = async () => {
    await c.saveManualCheckpoint(checkpointLabel || undefined);
    setCheckpointLabel("");
    setShowLabelInput(false);
  };

  return (
    <div
      data-testid="note-history-timeline"
      className="flex-1 min-h-0 flex flex-col"
    >
      {/* Active Note Header + Quick Checkpoint */}
      <div className="p-2.5 border-b border-sidebar-border/80 space-y-2 shrink-0 bg-sidebar-accent/10">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground truncate">
              {c.activeNode.name}
            </p>
            <p className="sidra-text-2xs text-muted-foreground">
              {c.revisions.length} saved {c.revisions.length === 1 ? "version" : "versions"}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="note-history-save-checkpoint-btn"
            disabled={c.isSavingCheckpoint}
            onClick={() => {
              if (showLabelInput) {
                void handleSaveCheckpoint();
              } else {
                setShowLabelInput(true);
              }
            }}
            className="h-7 px-2 sidra-text-2xs gap-1 shrink-0"
          >
            <BookmarkPlus className="h-3 w-3" />
            Save
          </Button>
        </div>

        {showLabelInput && (
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveCheckpoint();
            }}
          >
            <Input
              value={checkpointLabel}
              onChange={(e) => setCheckpointLabel(e.target.value)}
              placeholder="Milestone label (optional)..."
              aria-label="Checkpoint milestone label"
              className="h-7 text-xs flex-1"
              autoFocus
            />
            <Button
              type="submit"
              size="sm"
              disabled={c.isSavingCheckpoint}
              className="h-7 px-2 sidra-text-2xs"
            >
              OK
            </Button>
          </form>
        )}
      </div>

      {/* Chronological Grouped Timeline */}
      <ScrollArea className="flex-1">
        <div className="p-2.5 space-y-4">
          {c.isLoading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              Loading page history...
            </div>
          ) : c.groupedByDay.length === 0 ? (
            <div className="rounded-lg border border-dashed border-sidebar-border p-4 text-center space-y-2">
              <Clock className="h-5 w-5 mx-auto text-muted-foreground/60" />
              <p className="text-xs font-medium text-foreground">No versions recorded yet</p>
              <p className="sidra-text-2xs text-muted-foreground leading-relaxed">
                Edits are captured automatically in 5-minute sessions, or save a checkpoint
                manually anytime.
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-7 text-xs gap-1.5"
                onClick={() => void c.saveManualCheckpoint("Initial snapshot")}
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Save first version
              </Button>
            </div>
          ) : (
            c.groupedByDay.map((group) => (
              <div key={group.dayKey} className="space-y-1.5">
                <p className="px-1 sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.dayLabel}
                </p>
                <div className="space-y-1">
                  {group.items.map((rev) => {
                    const isSelected = c.activeHistoryPreview?.revisionId === rev.id;
                    return (
                      <button
                        key={rev.id}
                        type="button"
                        data-revision-id={rev.id}
                        aria-pressed={isSelected}
                        onClick={() => c.selectRevisionForPreview(rev)}
                        className={cn(
                          "w-full text-left rounded-lg border p-2.5 transition-colors space-y-1.5",
                          isSelected
                            ? "border-primary bg-primary/10 shadow-2xs"
                            : "border-sidebar-border/70 bg-sidebar/40 hover:bg-sidebar-accent/40",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {formatShortTime(rev.timestamp)}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {rev.label && (
                              <Badge
                                variant={rev.authorType === "system" ? "outline" : "secondary"}
                                className="sidra-text-2xs max-w-[120px] truncate"
                              >
                                {rev.label}
                              </Badge>
                            )}
                            <span
                              title={rev.source === "cloud" ? "Synced to cloud" : "Local history"}
                              className="text-muted-foreground/70"
                            >
                              {rev.source === "cloud" ? (
                                <Cloud className="h-3 w-3" />
                              ) : (
                                <HardDrive className="h-3 w-3" />
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <AuthorBadge item={rev} />
                        </div>

                        <p className="sidra-text-2xs text-muted-foreground line-clamp-2">
                          {rev.changeSummary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
