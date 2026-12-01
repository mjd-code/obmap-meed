import React from "react";
import { Clock, Layers } from "lucide-react";
import { cn } from "@/global/utils";
import { useUIStore } from "@/global/stores";
import { NoteHistoryTimelinePanel } from "@/domains/vcs/components/NoteHistoryTimelinePanel";
import { VcsVaultHistoryView } from "@/domains/vcs/components/VcsVaultHistoryView";

/**
 * Unified Version History Sidebar Panel (default Right Sidebar dock).
 * - `This Note`: Notion-style chronological Page History with Author/AI attribution & inline Visual Diff.
 * - `Vault & Proposals`: Vault-wide Checkpoints, Change Proposals (KMR), Branches & Upstream Sync.
 */
export const VcsSidebarPanel: React.FC = () => {
  const scope = useUIStore((s) => s.vcsHistoryScope);
  const setScope = useUIStore((s) => s.setVcsHistoryScope);

  return (
    <div
      className="h-full flex flex-col bg-sidebar text-sidebar-foreground"
      data-testid="vcs-sidebar-panel"
    >
      {/* Top Segmented Scope Switcher */}
      <div className="px-2.5 py-2 border-b border-sidebar-border shrink-0">
        <div
          role="tablist"
          aria-label="Version history scope"
          className="grid grid-cols-2 rounded-lg border border-sidebar-border bg-sidebar-accent/35 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === "note"}
            data-testid="vcs-scope-note"
            onClick={() => setScope("note")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md py-1 sidra-text-2xs font-medium transition-colors",
              scope === "note"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Clock className="h-3 w-3" />
            This Note
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === "vault"}
            data-testid="vcs-scope-vault"
            onClick={() => setScope("vault")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md py-1 sidra-text-2xs font-medium transition-colors",
              scope === "vault"
                ? "bg-background text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Layers className="h-3 w-3" />
            Vault &amp; Proposals
          </button>
        </div>
      </div>

      {scope === "note" ? <NoteHistoryTimelinePanel /> : <VcsVaultHistoryView />}
    </div>
  );
};
