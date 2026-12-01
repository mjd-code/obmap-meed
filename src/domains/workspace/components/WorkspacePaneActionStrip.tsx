/** Dynamic Pane Chrome Action Strip driven by `paneChromeRegistry` (ADR-0021). */

import { Plus, SplitSquareHorizontal, SplitSquareVertical, PanelRight} from "lucide-react";
import { cn } from "@/global/utils";
import { useUIStore } from "@/global/stores";
import { Button } from "@/global/ui/button";
import { ChromeSurfaceSlot } from "@/domains/workspace/components/ChromeSurfaceErrorBoundary";
import { WorkspaceLayoutPopover } from "@/domains/workspace/components/WorkspaceLayoutPopover";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useIsMobile } from "@/global/hooks/useMobile";
import { paneChromeRegistry, useChromeRegistryVersion } from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";
import type { ViewState } from "@/domains/workspace/shared/utils/workspace.types";

interface WorkspacePaneActionStripProps {
  groupId: string;
  rightSidebarOpen: boolean;
  onSetActiveGroup: (groupId: string) => void;
  onOpenView: (view: ViewState) => void;
  onSplitGroup: (groupId: string, direction: "horizontal" | "vertical") => void;
}

export function WorkspacePaneActionStrip({
  groupId,
  rightSidebarOpen,
  onSetActiveGroup,
  onOpenView,
  onSplitGroup,
}: WorkspacePaneActionStripProps) {
  useChromeRegistryVersion();
  const isMobile = useIsMobile();
  const topbarMode = useSidraConfigStore((s) =>
    isMobile
      ? s.config.appearance.chrome.mobile.topbar_mode
      : s.config.appearance.chrome.desktop.topbar_mode,
  );
  const paneActions = paneChromeRegistry.listPaneActions();

  return (
    <>
      <div className="flex items-center gap-0.5 px-1 shrink-0 border-l border-border bg-muted/30">
        {paneActions.map((action) => {
          if (action.render) {
            return (
              <ChromeSurfaceSlot
                key={action.id}
                surface="pane-action"
                itemId={action.id}
                render={() => <span data-pane-action={action.id}>{action.render!({ groupId })}</span>}
              />
            );
          }

          if (action.id === "new-tab") {
            return (
              <Button
                key={action.id}
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                aria-label={action.label}
                title={action.title}
                onClick={() => {
                  onSetActiveGroup(groupId);
                  onOpenView({ type: "empty", title: "New tab" });
                }}
              >
                <Plus className="w-3.5 h-3.5" />
              </Button>
            );
          }

          if (action.id === "split-horizontal" || action.id === "split-vertical") {
            const isHorizontal = action.id === "split-horizontal";
            return (
              <Button
                key={action.id}
                variant="ghost"
                size="icon"
                className="hidden md:inline-flex h-7 w-7 text-muted-foreground hover:text-foreground"
                aria-label={action.label}
                title={action.title}
                onClick={() => onSplitGroup(groupId, isHorizontal ? "horizontal" : "vertical")}
              >
                {isHorizontal ? (
                  <SplitSquareHorizontal className="w-3.5 h-3.5" />
                ) : (
                  <SplitSquareVertical className="w-3.5 h-3.5" />
                )}
              </Button>
            );
          }

          return null;
        })}
        {topbarMode !== "full" && (
          <WorkspaceLayoutPopover compact showQuickNav />
        )}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={(e) => {
          e.stopPropagation();
          useUIStore.getState().toggleRightSidebar();
        }}
        className={cn(
          "h-10 w-10 rounded-none border-l border-border shrink-0 text-muted-foreground hover:text-foreground hover:bg-accent/50",
          rightSidebarOpen && "bg-accent/60 text-primary",
        )}
        title={rightSidebarOpen ? "Collapse Right Sidebar" : "Expand Right Sidebar"}
        aria-label="Toggle Right Sidebar"
      >
        <PanelRight className="w-4 h-4" />
      </Button>
    </>
  );
}
