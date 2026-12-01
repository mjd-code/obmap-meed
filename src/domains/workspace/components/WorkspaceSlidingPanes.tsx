/** Horizontal Sliding Panes renderer (`tab_style === 'stacked'`, ADR-0021). */

import { cn } from "@/global/utils";
import { LeafView } from "@/domains/workspace/components/WorkspaceViewRegistry";
import type { WorkspaceLeaf } from "@/domains/workspace/shared/utils/workspace.types";

interface WorkspaceSlidingPanesProps {
  groupId: string;
  leaves: WorkspaceLeaf[];
  activeLeafId: string | null;
  onSelectLeaf: (groupId: string, leafId: string) => void;
}

export function WorkspaceSlidingPanes({
  groupId,
  leaves,
  activeLeafId,
  onSelectLeaf,
}: WorkspaceSlidingPanesProps) {
  return (
    <div
      data-testid="sliding-panes-container"
      className="flex h-full w-full overflow-x-auto overflow-y-hidden divide-x divide-border"
    >
      {leaves.map((leaf) => {
        const isTabActive = leaf.id === activeLeafId;
        return (
          <div
            key={leaf.id}
            className={cn(
              "flex h-full min-h-0 shrink-0 transition-all",
              isTabActive ? "min-w-[min(42rem,85%)] flex-1" : "min-w-[2.5rem] w-[min(26rem,60%)]",
            )}
          >
            <button
              type="button"
              data-sliding-pane-spine={leaf.id}
              onClick={() => onSelectLeaf(groupId, leaf.id)}
              aria-pressed={isTabActive}
              title={leaf.view.title}
              className={cn(
                "w-9 shrink-0 border-r border-border bg-muted/30 flex items-center justify-center sidra-text-xs font-medium select-none hover:bg-accent/50 transition-colors",
                isTabActive ? "bg-background text-foreground border-r-primary/50" : "text-muted-foreground",
              )}
            >
              <span className="[writing-mode:vertical-rl] rotate-180 truncate max-h-[85%]">
                {leaf.view.title}
              </span>
            </button>
            <div className="flex-1 min-w-0 h-full min-h-0">
              <LeafView leaf={leaf} isActive={isTabActive} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
