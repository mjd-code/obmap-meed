import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  Blocks,
  FolderTree,
  GripVertical,
  History,
  Link2,
  ListTree,
  PanelLeftClose,
  PanelRightClose,
  Pin,
  PinOff,
  Settings,
  Share2
} from 'lucide-react';
import { cn } from '@/global/utils';
import { Button } from '@/global/ui/button';
import { WorkspaceSidebarVaultFooter } from '@/domains/workspace/components/WorkspaceSidebarVaultFooter';
import { WorkspaceSidebarPanelBody } from '@/domains/workspace/components/WorkspaceSidebarPanelBody';
import { ChromeSurfaceSlot } from '@/domains/workspace/components/ChromeSurfaceErrorBoundary';
import { chromeLayoutService } from '@/domains/workspace/shared/api/ChromeLayoutService';
import {
  sidebarDockRegistry,
  useChromeRegistryVersion,
  type RegisteredDockPanelDescriptor,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import {
  SIDEBAR_PANEL_TITLES,
  useWorkspaceSidebarController,
  type SidebarPanelProps,
} from '@/domains/workspace/shared/hooks/useWorkspaceSidebarController';
import { useUIStore } from '@/global/stores';

function renderDockPanelIcon(panel: RegisteredDockPanelDescriptor): ReactNode {
  if (panel.icon) return panel.icon;
  switch (panel.id) {
    case 'files':
      return <FolderTree className="w-4 h-4" />;
    case 'share':
      return <Share2 className="w-4 h-4" />;
    case 'vcs':
      return <History className="w-4 h-4" />;
    case 'backlinks':
      return <Link2 className="w-4 h-4" />;
    case 'outline':
      return <ListTree className="w-4 h-4" />;
    case 'settings':
      return <Settings className="w-4 h-4" />;
    default:
      return <Blocks className="w-4 h-4" />;
  }
}

/**
 * Obsidian-style Composable Multi-Tab Sidebar Dock (Left & Right).
 * Row 1 (h-10): Icon-only tab strip on the left + Collapse button on the right.
 * Row 2 (h-8): Active panel title on the left + compact Pin & Move Dock buttons on the right.
 */
export function SidebarPanel({
  activeTool, side = 'left', pinned, onTogglePin, onClose, onSelectDockPanel, nodes = [],
  selectedNode = null, onNodeSelect = () => { }, onNodeOpen, onNodeMove, onNodeDelete,
  onNodeUpdate, onAddNode, isVaultMode = false, vaultName = null, currentVaultId = null,
  availableVaults = [], onSwitchVault = () => { }, onImportComplete,
}: SidebarPanelProps) {
  const storeLeftPinned = useUIStore((s) => s.leftSidebarPinned);
  const storeRightPinned = useUIStore((s) => s.rightSidebarPinned);
  const toggleLeftPin = useUIStore((s) => s.toggleLeftSidebarPin);
  const toggleRightPin = useUIStore((s) => s.toggleRightSidebarPin);
  const config = useSidraConfigStore((s) => s.config);
  useChromeRegistryVersion();

  const isRight = side === 'right';
  const isPinned = pinned ?? (isRight ? storeRightPinned : storeLeftPinned);
  const handleTogglePin = onTogglePin ?? (isRight ? toggleRightPin : toggleLeftPin);
  const controller = useWorkspaceSidebarController({
    side, pinned: isPinned, nodes, selectedNode, onNodeSelect, onNodeOpen, onImportComplete,
  });

  if (!activeTool) return null;

  const dockPanels = sidebarDockRegistry.getPanelsForSide(side, config);
  const activeDesc = sidebarDockRegistry.getPanel(activeTool);
  const panelTitle = activeDesc?.title ?? SIDEBAR_PANEL_TITLES[activeTool] ?? activeTool;

  const showVaultFooter = !isRight && Boolean(isVaultMode || availableVaults.length > 0 || vaultName);
  const vaultFooterNode = showVaultFooter ? (
    <WorkspaceSidebarVaultFooter
      vaultName={vaultName} currentVaultId={currentVaultId} availableVaults={availableVaults}
      folderCount={controller.folderCount} fileCount={controller.fileCount}
      onSwitchVault={onSwitchVault} onOpenSettings={controller.handleOpenSettings}
    />
  ) : null;

  const handleMoveOppositeDock = () => {
    const destSide = isRight ? 'left' : 'right';
    const remainingSameSide = dockPanels.filter((p) => p.id !== activeTool);
    chromeLayoutService.moveDockPanel(activeTool, destSide);
    if (destSide === 'right') {
      useUIStore.getState().setActiveTool(remainingSameSide[0]?.id ?? null);
      useUIStore.getState().setActiveRightTool(activeTool);
    } else {
      useUIStore.getState().setActiveRightTool(remainingSameSide[0]?.id ?? null);
      useUIStore.getState().setActiveTool(activeTool);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-background/60 backdrop-blur-xs md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={controller.panelRef}
        aria-label={isRight ? 'Right Workspace Sidebar' : 'Left Workspace Sidebar'}
        data-dock-side={side}
        className={cn(
          'h-full bg-sidebar flex flex-col shrink-0 w-[260px] max-w-[82vw] md:w-[var(--sidra-sidebar-width)]',
          isRight
            ? 'fixed inset-y-0 right-0 z-40 shadow-2xl md:static md:z-auto md:shadow-none md:relative border-l border-sidebar-border animate-in slide-in-from-right-2 duration-200 ease-out'
            : 'fixed inset-y-0 left-0 z-40 shadow-2xl md:static md:z-auto md:shadow-none md:relative border-r border-sidebar-border animate-in slide-in-from-left-2 duration-200 ease-out',
        )}
        style={{ '--sidra-sidebar-width': `${controller.width}px` } as React.CSSProperties}
      >
        {/* Row 1 (Obsidian-style): Icon-only tab strip on the left + Collapse button on the right */}
        <div
          data-testid={`sidebar-icon-row-${side}`}
          className="h-10 px-2 flex items-center justify-between gap-1 border-b border-sidebar-border bg-sidebar shrink-0"
        >
          <div
            data-testid={`dock-tabs-${side}`}
            role="tablist"
            aria-label={`${isRight ? 'Right' : 'Left'} sidebar tabs`}
            className="flex items-center gap-0.5 overflow-x-auto no-scrollbar min-w-0"
          >
            {dockPanels.map((panel) => {
              const active = panel.id === activeTool;
              return (
                <button
                  key={panel.id}
                  type="button"
                  role="tab"
                  data-dock-tab={panel.id}
                  aria-selected={active}
                  aria-label={panel.title}
                  title={panel.title}
                  onClick={() => onSelectDockPanel?.(panel.id)}
                  className={cn(
                    'relative h-7 w-7 rounded-md flex items-center justify-center shrink-0 transition-colors',
                    active
                      ? 'bg-sidebar-accent text-primary shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
                  )}
                >
                  {renderDockPanelIcon(panel)}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-7 w-7 text-muted-foreground hover:text-foreground shrink-0"
            aria-label={`Close ${panelTitle}`}
            title={`Collapse ${isRight ? 'right' : 'left'} sidebar`}
          >
            {isRight ? <PanelRightClose className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </Button>
        </div>

        {/* Row 2: Active panel title on the left + compact Pin & Move Dock actions on the right */}
        <div
          data-testid={`sidebar-title-row-${side}`}
          className="h-8 px-3 flex items-center justify-between gap-2 border-b border-sidebar-border/60 bg-muted/15 shrink-0"
        >
          <span
            data-testid={`sidebar-panel-title-${side}`}
            className="text-xs font-semibold text-sidebar-foreground truncate"
          >
            {panelTitle}
          </span>
          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleTogglePin}
              className={cn(
                'h-6 w-6',
                isPinned
                  ? 'text-primary bg-primary/15'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              aria-label={isPinned ? `Unpin ${side} sidebar` : `Pin ${side} sidebar`}
              aria-pressed={isPinned}
              title={isPinned ? 'Pinned (stays open)' : 'Unpinned (auto-hides on outside click)'}
            >
              {isPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-testid={`move-dock-panel-${activeTool}`}
              onClick={handleMoveOppositeDock}
              className="h-6 w-6 text-muted-foreground hover:text-foreground"
              aria-label={`Move ${panelTitle} to ${isRight ? 'left' : 'right'} dock`}
              title={isRight ? 'Move panel to Left Sidebar' : 'Move panel to Right Sidebar'}
            >
              <ArrowLeftRight className="w-3 h-3" />
            </Button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <ChromeSurfaceSlot
            surface="dock"
            itemId={activeTool}
            render={() => (
              <WorkspaceSidebarPanelBody
                activeTool={activeTool}
                panelTitle={panelTitle}
                activeDesc={activeDesc}
                nodes={nodes}
                selectedNode={selectedNode}
                onNodeSelect={onNodeSelect}
                onNodeOpen={onNodeOpen}
                onNodeMove={onNodeMove}
                onNodeDelete={onNodeDelete}
                onNodeUpdate={onNodeUpdate}
                onAddNode={onAddNode}
                currentVaultId={currentVaultId}
                controller={controller}
                vaultFooterNode={vaultFooterNode}
              />
            )}
          />
        </div>

        <div
          className={cn(
            'hidden md:block absolute top-0 w-1 h-full cursor-col-resize group hover:bg-primary/50 transition-colors',
            isRight ? 'left-0' : 'right-0',
            controller.isResizing && 'bg-primary/50',
          )}
          onMouseDown={controller.handleResizeStart}
        >
          <div
            className={cn(
              'absolute top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity',
              isRight ? 'left-0 -translate-x-1/2' : 'right-0 translate-x-1/2',
            )}
          >
            <GripVertical className="w-3 h-3 text-muted-foreground" />
          </div>
        </div>
      </aside>
    </>
  );
}

export { SidebarPanel as WorkspaceSidebarPanel };
