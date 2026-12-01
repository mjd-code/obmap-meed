import { useEffect } from 'react';
import { SidebarPanel } from '@/domains/workspace/components/WorkspaceSidebarPanel';
import {
  addNodeAction,
  deleteNodeAction,
  moveNodeAction,
  updateNodeAction,
} from '@/domains/workspace/shared/api/workspaceActions';
import { useAuth } from '@/domains/auth/shared/hooks/useAuth';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import {
  sidebarDockRegistry,
  useChromeRegistryVersion,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import {
  allGroups,
  useWorkspaceStore,
} from '@/domains/workspace/shared/stores/useWorkspaceStore';
import { useNodeStore, useUIStore, useVaultStore } from '@/global/stores';

export interface WorkspaceRightSidebarProps {
  /** Whether opening the right sidebar with Settings active should auto-open a Settings tab. */
  syncWorkspaceTab?: boolean;
}

/** Right-side composable multi-tab dock hosting Workspace Settings, Backlinks, Outline, or extension panels. */
export function WorkspaceRightSidebar({ syncWorkspaceTab = true }: WorkspaceRightSidebarProps) {
  const rightSidebarOpen = useUIStore((s) => s.rightSidebarOpen);
  const setRightSidebarOpen = useUIStore((s) => s.setRightSidebarOpen);
  const activeRightTool = useUIStore((s) => s.activeRightTool);
  const setActiveRightTool = useUIStore((s) => s.setActiveRightTool);
  const rightSidebarPinned = useUIStore((s) => s.rightSidebarPinned);
  const toggleRightSidebarPin = useUIStore((s) => s.toggleRightSidebarPin);
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const nodes = useNodeStore((s) => s.nodes);
  const selectedNode = useNodeStore((s) => s.selectedNode);
  const setSelectedNode = useNodeStore((s) => s.setSelectedNode);
  const openView = useWorkspaceStore((s) => s.openView);
  const config = useSidraConfigStore((s) => s.config);
  const { user, session } = useAuth();
  const isAuthenticated = !!user && !!session;
  useChromeRegistryVersion();

  const rightPanels = sidebarDockRegistry.getPanelsForSide('right', config);
  const effectiveTool =
    activeRightTool && rightPanels.some((p) => p.id === activeRightTool)
      ? activeRightTool
      : rightPanels[0]?.id ?? null;

  useEffect(() => {
    if (!rightSidebarOpen || !syncWorkspaceTab || effectiveTool !== 'settings') return;
    const ws = useWorkspaceStore.getState();
    const hasSettingsLeaf = allGroups(ws.root).some((g) =>
      g.leaves.some((l) => l.view.type === 'settings' || l.view.type === 'workspace-setup'),
    );
    if (!hasSettingsLeaf) {
      ws.openView({
        type: 'settings',
        title: 'Workspace Settings',
        settingsSection: 'personal_profile',
      });
    }
  }, [effectiveTool, rightSidebarOpen, syncWorkspaceTab]);

  if (!rightSidebarOpen || !effectiveTool) return null;

  return (
    <SidebarPanel
      side="right"
      activeTool={effectiveTool}
      pinned={rightSidebarPinned}
      onTogglePin={toggleRightSidebarPin}
      onSelectDockPanel={(panelId) => setActiveRightTool(panelId)}
      onClose={() => setRightSidebarOpen(false)}
      nodes={nodes}
      selectedNode={selectedNode}
      onNodeSelect={(node) => setSelectedNode(node as never)}
      onNodeOpen={(node) => {
        setSelectedNode(node as never);
        openView({ type: 'markdown', nodeId: node.id, title: node.name });
      }}
      onNodeMove={(nodeId, newParentId) => moveNodeAction(nodeId, newParentId)}
      onNodeDelete={(nodeId) => deleteNodeAction(nodeId, isAuthenticated)}
      onNodeUpdate={(node) => updateNodeAction(node as never, isAuthenticated)}
      onAddNode={(type) => addNodeAction(type)}
      currentVaultId={currentVaultId}
    />
  );
}
