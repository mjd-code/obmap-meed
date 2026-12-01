import { useState, useRef, useCallback } from 'react';
import { IconRibbon, type RibbonTool } from '@/domains/workspace/components/WorkspaceIconRibbon';
import { SidebarPanel } from '@/domains/workspace/components/WorkspaceSidebarPanel';
import { useUIStore, useNodeStore, useVaultStore } from '@/global/stores';
import { useWorkspaceStore } from '@/domains/workspace/shared/stores/useWorkspaceStore';
import { openDeepExplorerTab, openGraphCanvas } from '@/domains/workspace/shared/api/graphCanvasCommands';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { sidebarDockRegistry } from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import { useAuth } from '@/domains/auth/shared/hooks/useAuth';
import { useAuthorizedVaults } from '@/domains/workspace/shared/hooks/useAuthorizedVaults';
import { getVaultManager } from '@/domains/vault/shared/api/VaultManagerSingleton';
import {
  moveNodeAction,
  addNodeAction,
  deleteNodeAction,
  updateNodeAction,
  importCompleteAction,
  closeVaultAction,
  switchVaultAction,
} from '@/domains/workspace/shared/api/workspaceActions';

export interface RibbonProps {
  renderPart?: 'all' | 'ribbon-only' | 'left-dock-only';
}

export function Ribbon({ renderPart = 'all' }: RibbonProps) {
  const activeTool = useUIStore((s) => s.activeTool);
  const activeRightTool = useUIStore((s) => s.activeRightTool);
  const rightSidebarOpen = useUIStore((s) => s.rightSidebarOpen);
  const setActiveTool = useUIStore((s) => s.setActiveTool);
  const setActiveRightTool = useUIStore((s) => s.setActiveRightTool);
  const setRightSidebarOpen = useUIStore((s) => s.setRightSidebarOpen);
  const openView = useWorkspaceStore((s) => s.openView);
  const config = useSidraConfigStore((s) => s.config);

  const { user, session } = useAuth();
  const isAuthenticated = !!user && !!session;

  const nodes = useNodeStore((s) => s.nodes);
  const selectedNode = useNodeStore((s) => s.selectedNode);
  const setSelectedNode = useNodeStore((s) => s.setSelectedNode);
  const currentVaultId = useVaultStore((s) => s.currentVaultId);

  const vaultManager = getVaultManager();
  const vault = currentVaultId ? vaultManager.getVault(currentVaultId) : null;
  const vaultName = vault?.name ?? null;
  const vaultLocation = vault?.location;

  const lastActionTimestampRef = useRef<number>(0);
  const ACTION_COOLDOWN_MS = 250;

  const handleToolSelect = (tool: RibbonTool) => {
    const rightPanelIds = sidebarDockRegistry.getPanelsForSide('right', config).map((p) => p.id);
    if (rightPanelIds.includes(tool)) {
      if (rightSidebarOpen && activeRightTool === tool) {
        setRightSidebarOpen(false);
      } else {
        setActiveRightTool(tool);
      }
      return;
    }
    setActiveTool(activeTool === tool ? null : tool);
  };

  const handleOpenGraph = useCallback(() => {
    const now = Date.now();
    if (now - lastActionTimestampRef.current < ACTION_COOLDOWN_MS) return;
    lastActionTimestampRef.current = now;
    openGraphCanvas('graph');
  }, []);

  const handleOpenMindmap = useCallback(() => {
    const now = Date.now();
    if (now - lastActionTimestampRef.current < ACTION_COOLDOWN_MS) return;
    lastActionTimestampRef.current = now;
    openGraphCanvas('mindmap');
  }, []);

  const handleOpenDeepExplorer = useCallback(() => {
    const now = Date.now();
    if (now - lastActionTimestampRef.current < ACTION_COOLDOWN_MS) return;
    lastActionTimestampRef.current = now;
    openDeepExplorerTab();
  }, []);

  const availableVaults = useAuthorizedVaults(user?.id, renderPart !== 'ribbon-only');

  const rightPanelIds = sidebarDockRegistry.getPanelsForSide('right', config).map((p) => p.id);
  const leftTool = activeTool && !rightPanelIds.includes(activeTool) ? activeTool : null;
  const ribbonPos = config.appearance.chrome.desktop.ribbon_position;
  const isHorizontalRibbon = ribbonPos === 'top' || ribbonPos === 'bottom';

  const ribbonNode =
    renderPart !== 'left-dock-only' && ribbonPos !== 'hidden' ? (
      <div className={isHorizontalRibbon ? 'hidden md:flex w-full shrink-0' : 'hidden md:flex h-full shrink-0'}>
        <IconRibbon
          activeTool={leftTool}
          activeRightTool={activeRightTool}
          rightSidebarOpen={rightSidebarOpen}
          position={ribbonPos}
          onToolSelect={handleToolSelect}
          onOpenCanvas={handleOpenGraph}
          onOpenExplorer={handleOpenDeepExplorer}
          onOpenGraph={handleOpenGraph}
          onOpenMindmap={handleOpenMindmap}
          onOpenDeepExplorer={handleOpenDeepExplorer}
        />
      </div>
    ) : null;

  const leftDockNode =
    renderPart !== 'ribbon-only' && leftTool ? (
      <SidebarPanel
        side="left"
        activeTool={leftTool}
        selectedNode={selectedNode}
        onSelectDockPanel={(panelId) => setActiveTool(panelId)}
        onClose={() => setActiveTool(null)}
        nodes={nodes}
        onNodeSelect={(node) => setSelectedNode(node)}
        onNodeOpen={(node) => {
          setSelectedNode(node);
          openView({ type: 'markdown', nodeId: node.id, title: node.name });
          if (window.innerWidth < 768 && !useUIStore.getState().leftSidebarPinned) {
            setActiveTool(null);
          }
        }}
        onNodeMove={(nodeId, newParentId) => moveNodeAction(nodeId, newParentId)}
        onNodeDelete={(nodeId) => deleteNodeAction(nodeId, isAuthenticated)}
        onNodeUpdate={(node) => updateNodeAction(node, isAuthenticated)}
        onAddNode={(type) => addNodeAction(type)}
        isVaultMode={!!currentVaultId}
        vaultName={vaultName}
        vaultLocation={vaultLocation}
        currentVaultId={currentVaultId}
        availableVaults={availableVaults}
        onSwitchVault={(vaultId) => switchVaultAction(vaultId)}
        onCloseVault={() => closeVaultAction()}
        onImportComplete={(imported, updated) =>
          importCompleteAction(imported, updated, isAuthenticated)
        }
      />
    ) : null;

  if (renderPart === 'ribbon-only') return ribbonNode;
  if (renderPart === 'left-dock-only') return leftDockNode;
  return (
    <>
      {ribbonNode}
      {leftDockNode}
    </>
  );
}

export { Ribbon as WorkspaceRibbon };
