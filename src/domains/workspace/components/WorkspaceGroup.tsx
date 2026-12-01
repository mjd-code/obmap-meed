/**
 * A tab group: the tab strip plus the active leaf's view.
 * Tabs can be dragged to reorder, moved to another group, or dropped on the
 * edges of the content area to create a split.
 */

import { useState } from "react";
import { cn } from "@/global/utils";
import { useUIStore } from "@/global/stores";
import { useIsMobile } from "@/global/hooks/useMobile";
import { useMobileKeyboardCompact } from "@/global/hooks/useVisualViewport";
import { LeafView } from "@/domains/workspace/components/WorkspaceViewRegistry";
import { WorkspaceSlidingPanes } from "@/domains/workspace/components/WorkspaceSlidingPanes";
import { WorkspaceGroupTabStrip } from "@/domains/workspace/components/WorkspaceGroupTabStrip";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import {
  sidebarDockRegistry,
  useChromeRegistryVersion,
} from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";
import type { WorkspaceGroup } from "@/domains/workspace/shared/utils/workspace.types";

type Edge = "left" | "right" | "top" | "bottom" | null;

export function WorkspaceGroup({
  group,
  isActive,
}: {
  group: WorkspaceGroup;
  isActive: boolean;
}) {
  const {
    setActiveLeaf,
    setActiveGroup,
    closeLeaf,
    togglePin,
    splitGroup,
    moveLeaf,
    moveLeafToNewSplit,
    openView,
  } = useWorkspaceStore();

  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [edge, setEdge] = useState<Edge>(null);
  const isMobile = useIsMobile();
  const hideChromeForMobileIme = useMobileKeyboardCompact();
  const config = useSidraConfigStore((s) => s.config);
  useChromeRegistryVersion();

  const tabBarPosition = isMobile
    ? config.appearance.chrome.mobile.tab_bar_position
    : config.appearance.chrome.desktop.tab_bar_position;
  const topbarMode = isMobile
    ? config.appearance.chrome.mobile.topbar_mode
    : config.appearance.chrome.desktop.topbar_mode;
  const isFullscreenAutoHide = topbarMode === "auto-hide" || topbarMode === "hidden";
  const tabStyle = config.appearance.chrome.desktop.tab_style;

  const isLeftSidebarOpen = useUIStore(
    (s) =>
      s.activeTool !== null &&
      !sidebarDockRegistry.getPanelsForSide("right", config).some((p) => p.id === s.activeTool),
  );
  const rightSidebarOpen = useUIStore((s) => s.rightSidebarOpen);

  const activeLeaf =
    group.leaves.find((l) => l.id === group.activeLeafId) ??
    group.leaves[0] ??
    null;

  const edgeFromEvent = (e: React.DragEvent<HTMLDivElement>): Edge => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (x < 0.2) return "left";
    if (x > 0.8) return "right";
    if (y < 0.2) return "top";
    if (y > 0.8) return "bottom";
    return null;
  };

  return (
    <div
      data-tab-bar-position={tabBarPosition}
      data-tab-style={tabStyle}
      className={cn(
        "flex flex-col min-w-0 min-h-0 h-full bg-background",
        isActive && "ring-1 ring-inset ring-sidebar-ring/40",
      )}
      onMouseDown={() => !isActive && setActiveGroup(group.id)}
    >
      {/* 
        TABS MANAGEMENT STRIP:
        - Mobile & Tablet (< lg): Menjadi BOTTOM BAR (order-2) dengan border-t
        - Desktop (>= lg): Tetap menjadi HEADER/TOP BAR (lg:order-1) dengan border-b
      */}
      {tabBarPosition !== "hidden" && !hideChromeForMobileIme && (
        <WorkspaceGroupTabStrip
          group={group}
          activeLeaf={activeLeaf}
          tabBarPosition={tabBarPosition}
          tabStyle={tabStyle}
          isFullscreenAutoHide={isFullscreenAutoHide}
          isLeftSidebarOpen={isLeftSidebarOpen}
          rightSidebarOpen={rightSidebarOpen}
          dropIndex={dropIndex}
          setDropIndex={setDropIndex}
          setActiveLeaf={setActiveLeaf}
          setActiveGroup={setActiveGroup}
          closeLeaf={closeLeaf}
          moveLeaf={moveLeaf}
          openView={(view, opts) => openView(view, opts?.newTab ? "tab" : undefined)}
          splitGroup={splitGroup}
        />
      )}

      <div
        className={cn(
          "relative flex-1 min-h-0 overflow-hidden",
          tabBarPosition === "top" && "order-2",
          tabBarPosition === "bottom" && "order-1",
          tabBarPosition === "adaptive" && "order-1 lg:order-2",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setEdge(edgeFromEvent(e));
        }}
        onDragLeave={() => setEdge(null)}
        onDrop={(e) => {
          e.preventDefault();
          const id =
            e.dataTransfer.getData("application/x-workspace-leaf") ||
            e.dataTransfer.getData("text/plain");
          const where = edgeFromEvent(e);
          setEdge(null);
          if (!id) return;
          if (!where) {
            moveLeaf(id, group.id);
            return;
          }
          moveLeafToNewSplit(
            id,
            group.id,
            where === "left" || where === "right" ? "horizontal" : "vertical",
            where === "left" || where === "top",
          );
        }}
      >
        {tabStyle === "stacked" ? (
          <WorkspaceSlidingPanes
            groupId={group.id}
            leaves={group.leaves}
            activeLeafId={activeLeaf?.id ?? null}
            onSelectLeaf={setActiveLeaf}
          />
        ) : (
          group.leaves.map((leaf) => {
            const isTabActive = leaf.id === activeLeaf?.id;
            return (
              <div
                key={leaf.id}
                className={cn("w-full h-full min-h-0", !isTabActive && "hidden")}
                aria-hidden={!isTabActive}
              >
                <LeafView leaf={leaf} isActive={isTabActive} />
              </div>
            );
          })
        )}

        {edge && (
          <div
            className={cn(
              "pointer-events-none absolute bg-primary/20 border border-primary",
              edge === "left" && "left-0 top-0 bottom-0 w-1/2",
              edge === "right" && "right-0 top-0 bottom-0 w-1/2",
              edge === "top" && "left-0 top-0 right-0 h-1/2",
              edge === "bottom" && "left-0 bottom-0 right-0 h-1/2",
            )}
          />
        )}
      </div>
    </div>
  );
}