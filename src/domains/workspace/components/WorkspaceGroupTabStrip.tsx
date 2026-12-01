import { Pin, X, PanelLeft } from "lucide-react";
import { cn } from "@/global/utils";
import { useUIStore } from "@/global/stores";
import { Button } from "@/global/ui/button";
import { TabContextMenu } from "@/domains/workspace/components/WorkspaceTabContextMenu";
import { WorkspacePaneActionStrip } from "@/domains/workspace/components/WorkspacePaneActionStrip";
import type {
  ViewState,
  WorkspaceGroup as WorkspaceGroupModel,
  WorkspaceLeaf,
} from "@/domains/workspace/shared/utils/workspace.types";

const WORKSPACE_LEAF_DRAG_KEY = "application/x-workspace-leaf";

function readWorkspaceDraggedLeafId(e: React.DragEvent): string {
  return e.dataTransfer.getData(WORKSPACE_LEAF_DRAG_KEY) || e.dataTransfer.getData("text/plain");
}

interface WorkspaceGroupTabStripProps {
  group: WorkspaceGroupModel;
  activeLeaf: WorkspaceLeaf | null;
  tabBarPosition: "top" | "bottom" | "adaptive" | "hidden";
  tabStyle: "classic" | "pills" | "minimal" | "stacked";
  isFullscreenAutoHide: boolean;
  isLeftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  dropIndex: number | null;
  setDropIndex: React.Dispatch<React.SetStateAction<number | null>>;
  setActiveLeaf: (groupId: string, leafId: string) => void;
  setActiveGroup: (groupId: string) => void;
  closeLeaf: (leafId: string) => void;
  moveLeaf: (leafId: string, targetGroupId: string, targetIndex?: number) => void;
  openView: (view: ViewState, opts?: { groupId?: string; newTab?: boolean }) => void;
  splitGroup: (groupId: string, direction: "horizontal" | "vertical") => void;
}

export function WorkspaceGroupTabStrip({
  group,
  activeLeaf,
  tabBarPosition,
  tabStyle,
  isFullscreenAutoHide,
  isLeftSidebarOpen,
  rightSidebarOpen,
  dropIndex,
  setDropIndex,
  setActiveLeaf,
  setActiveGroup,
  closeLeaf,
  moveLeaf,
  openView,
  splitGroup,
}: WorkspaceGroupTabStripProps) {
  return (
    <div
      data-testid="workspace-tab-bar"
      className={cn(
        "flex items-stretch bg-muted/30 shrink-0 select-none transition-all",
        isFullscreenAutoHide
          ? "h-1.5 opacity-0 overflow-hidden hover:h-10 hover:opacity-100 focus-within:h-10 focus-within:opacity-100"
          : "h-10",
        tabBarPosition === "top" && "order-1 border-b border-border",
        tabBarPosition === "bottom" && "order-2 border-t border-border",
        tabBarPosition === "adaptive" && "order-2 lg:order-1 border-t lg:border-t-0 lg:border-b border-border",
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={(e) => {
          e.stopPropagation();
          const ui = useUIStore.getState();
          if (isLeftSidebarOpen) {
            ui.setActiveTool(null);
          } else {
            ui.setActiveTool(ui.activeTool || "files");
          }
        }}
        className={cn(
          "h-10 w-10 rounded-none border-r border-border shrink-0 text-muted-foreground hover:text-foreground hover:bg-accent/50",
          isLeftSidebarOpen && "bg-accent/60 text-primary",
        )}
        title={isLeftSidebarOpen ? "Collapse Left Sidebar" : "Expand Left Sidebar"}
        aria-label="Toggle Left Sidebar"
      >
        <PanelLeft className="w-4 h-4" />
      </Button>

      <div className="flex-1 flex items-stretch min-w-0 overflow-x-auto no-scrollbar">
        {group.leaves.map((leaf, index) => {
          const isLastPinned = leaf.pinned && !group.leaves[index + 1]?.pinned;

          return (
            <TabContextMenu key={leaf.id} leaf={leaf} group={group} index={index}>
              <div
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(WORKSPACE_LEAF_DRAG_KEY, leaf.id);
                  e.dataTransfer.setData("text/plain", leaf.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropIndex(index);
                }}
                onDragLeave={() => setDropIndex((i) => (i === index ? null : i))}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const id = readWorkspaceDraggedLeafId(e);
                  setDropIndex(null);
                  if (id) moveLeaf(id, group.id, index);
                }}
                onClick={() => setActiveLeaf(group.id, leaf.id)}
                onDoubleClick={(e) => {
                  e.currentTarget.dispatchEvent(
                    new MouseEvent("contextmenu", {
                      bubbles: true,
                      cancelable: true,
                      clientX: e.clientX,
                      clientY: e.clientY,
                    }),
                  );
                }}
                className={cn(
                  "group relative flex items-center gap-2 px-3 text-xs cursor-pointer select-none whitespace-nowrap shrink-0 transition-colors",
                  tabStyle === "pills"
                    ? "my-1 mx-0.5 px-2.5 rounded-md border border-transparent"
                    : tabStyle === "minimal"
                      ? "border-r border-transparent"
                      : "border-r border-border",
                  leaf.id === activeLeaf?.id
                    ? tabStyle === "pills"
                      ? "bg-primary/15 text-primary font-medium"
                      : tabStyle === "minimal"
                        ? "text-foreground font-semibold underline decoration-primary underline-offset-4"
                        : "bg-background text-foreground shadow-xs font-medium"
                    : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
                  leaf.pinned && tabStyle !== "minimal" && "bg-muted/40 font-medium",
                  isLastPinned && tabStyle === "classic" && "border-r-2 border-r-border/80 shadow-[1px_0_0_0_hsl(var(--border))]",
                  dropIndex === index && "border-l-2 border-l-primary",
                )}
                title={leaf.pinned ? `[Pinned] ${leaf.view.title}` : leaf.view.title}
              >
                {leaf.pinned && <Pin className="w-3 h-3 shrink-0 text-primary rotate-45" />}
                <span className={cn("truncate", leaf.pinned ? "max-w-[7rem]" : "max-w-[12rem]")}>
                  {leaf.view.title}
                </span>
                {!leaf.pinned && (
                  <button
                    type="button"
                    aria-label={`Tutup ${leaf.view.title}`}
                    className="opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground p-1 rounded transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeLeaf(leaf.id);
                    }}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </TabContextMenu>
          );
        })}

        <div
          className="flex-1 min-w-8"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const id = readWorkspaceDraggedLeafId(e);
            if (id) moveLeaf(id, group.id);
          }}
        />
      </div>

      <WorkspacePaneActionStrip
        groupId={group.id}
        rightSidebarOpen={rightSidebarOpen}
        onSetActiveGroup={setActiveGroup}
        onOpenView={openView}
        onSplitGroup={splitGroup}
      />
    </div>
  );
}
