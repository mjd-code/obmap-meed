import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { toast } from "sonner";
import {
  getSubSettingDefinition,
  resolveSettingsSelection,
  type SettingsSelection,
} from "@/domains/settings/shared/utils/settingsCatalog";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import type { RibbonTool } from "@/domains/workspace/components/WorkspaceIconRibbon";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useUIStore } from "@/global/stores";
import { useFolderNavigation } from "@/domains/workspace/shared/hooks/useFolderNavigation";
import { buildSidebarUploadNodes } from "@/domains/workspace/shared/utils/sidebarUploadHelper";

export interface SidebarNode {
  id: string;
  name: string;
  content: string;
  type: "folder" | "file" | "media" | "pdf";
  parentId: string | null;
  depth: number;
  tags: string[];
  mediaType?: "image" | "audio" | "video" | "pdf" | "epub";
  mimeType?: string;
  dataUrl?: string;
}

export interface SidebarPanelProps {
  activeTool: RibbonTool | null;
  side?: "left" | "right";
  pinned?: boolean;
  onTogglePin?: () => void;
  onClose: () => void;
  nodes?: SidebarNode[];
  selectedNode?: SidebarNode | null;
  onNodeSelect?: (node: SidebarNode) => void;
  onNodeOpen?: (node: SidebarNode) => void;
  onNodeMove?: (nodeId: string, newParentId: string | null) => void;
  onNodeDelete?: (nodeId: string) => Promise<void> | void;
  onNodeUpdate?: (node: SidebarNode) => Promise<void> | void;
  onAddNode?: (type: "folder" | "file") => void;
  isVaultMode?: boolean;
  vaultName?: string | null;
  vaultLocation?: "folder" | "cloud";
  currentVaultId?: string | null;
  availableVaults?: Array<{
    id: string;
    name: string;
    location: "folder" | "cloud";
    nodeCount: number;
  }>;
  onSwitchVault?: (vaultId: string) => void;
  onCloseVault?: () => void;
  graphConfigTrigger?: React.ReactNode;
  onImportComplete?: (importedNodes: SidebarNode[], updatedNodes?: SidebarNode[]) => void;
  onSelectDockPanel?: (panelId: string) => void;
}

const MIN_WIDTH = 200;
const MAX_WIDTH = 450;
const DEFAULT_WIDTH = 260;

export const SIDEBAR_PANEL_TITLES: Record<string, string> = {
  files: "File Explorer",
  share: "Share & Publish",
  vcs: "Version History",
  settings: "Settings",
  backlinks: "Backlinks",
  outline: "Document Outline",
};

interface UseWorkspaceSidebarControllerParams {
  side?: "left" | "right";
  pinned?: boolean;
  nodes: SidebarNode[];
  selectedNode: SidebarNode | null;
  onNodeSelect: (node: SidebarNode) => void;
  onNodeOpen?: (node: SidebarNode) => void;
  onImportComplete?: (importedNodes: SidebarNode[], updatedNodes?: SidebarNode[]) => void;
}

/**
 * Headless controller for WorkspaceSidebarPanel.
 * Encapsulates resize dragging, settings search/selection, folder expansion, and media uploads.
 */
export function useWorkspaceSidebarController({
  side = "left",
  pinned,
  nodes,
  selectedNode,
  onNodeSelect,
  onNodeOpen,
  onImportComplete,
}: UseWorkspaceSidebarControllerParams) {
  const openView = useWorkspaceStore((state) => state.openView);
  const activeLeafSettingsSection = useWorkspaceStore((state) => {
    const leaf = state.getActiveLeaf();
    return leaf?.view.type === "settings" ? leaf.view.settingsSection : undefined;
  });
  const setExpandedFolderIds = useUIStore((state) => state.setExpandedFolderIds);
  const setRightSidebarOpen = useUIStore((state) => state.setRightSidebarOpen);
  const storeSettingsSelection = useSettingsHubStore((state) => state.selection);
  const selectCatalogSettings = useSettingsHubStore((state) => state.selectSettings);
  const { expandedFolders } = useFolderNavigation();

  const settingsSelection: SettingsSelection = useMemo(() => {
    if (!activeLeafSettingsSection) return storeSettingsSelection;
    if (storeSettingsSelection.subSettingId === activeLeafSettingsSection) {
      return storeSettingsSelection;
    }
    return resolveSettingsSelection(activeLeafSettingsSection);
  }, [activeLeafSettingsSection, storeSettingsSelection]);
  const [settingsSearch, setSettingsSearch] = useState("");
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [sortBy, setSortBy] = useState<"name" | "type">("type");
  const [uploadAcceptFilter, setUploadAcceptFilter] = useState<string>("image/*,audio/*,.pdf");

  const panelRef = useRef<HTMLDivElement>(null);
  const fileUploadInputRef = useRef<HTMLInputElement>(null);

  const folderCount = useMemo(() => nodes.filter((n) => n.type === "folder").length, [nodes]);
  const fileCount = useMemo(() => nodes.filter((n) => n.type === "file").length, [nodes]);

  const handleOpenSettings = useCallback(() => {
    openView({
      type: "settings",
      title: "Workspace Settings",
      settingsSection: settingsSelection.subSettingId,
    });
    setRightSidebarOpen(true);
  }, [setRightSidebarOpen, openView, settingsSelection.subSettingId]);

  const selectSettingsCatalogItem = useCallback(
    (sel: SettingsSelection) => {
      const next = selectCatalogSettings(sel.subSettingId, sel.sectionId);
      const subDef = getSubSettingDefinition(next.subSettingId);
      openView({ type: "settings", title: subDef.label, settingsSection: next.subSettingId });
      const isRightPinned = pinned ?? useUIStore.getState().rightSidebarPinned;
      if (typeof window !== "undefined" && window.innerWidth < 768 && !isRightPinned) {
        setRightSidebarOpen(false);
      }
    },
    [openView, pinned, selectCatalogSettings, setRightSidebarOpen],
  );

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    const handleResizeMove = (e: MouseEvent) => {
      if (!isResizing || !panelRef.current) return;
      const panelRect = panelRef.current.getBoundingClientRect();
      const newWidth =
        side === "right" ? panelRect.right - e.clientX : e.clientX - panelRect.left;
      setWidth(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, newWidth)));
    };

    const handleResizeEnd = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleResizeMove);
      document.addEventListener("mouseup", handleResizeEnd);
    }

    return () => {
      document.removeEventListener("mousemove", handleResizeMove);
      document.removeEventListener("mouseup", handleResizeEnd);
    };
  }, [isResizing, side]);

  const expandAll = useCallback(() => {
    setExpandedFolderIds(
      nodes.filter((node) => node.type === "folder").map((node) => node.id),
    );
  }, [nodes, setExpandedFolderIds]);

  const collapseAll = useCallback(() => {
    setExpandedFolderIds([]);
  }, [setExpandedFolderIds]);

  const triggerUpload = useCallback((accept: string) => {
    setUploadAcceptFilter(accept);
    setTimeout(() => {
      fileUploadInputRef.current?.click();
    }, 50);
  }, []);

  const handleFileUploadChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;

      const newNodes = await buildSidebarUploadNodes(files, nodes, selectedNode);
      if (newNodes.length > 0 && onImportComplete) {
        onImportComplete(newNodes);
        toast.success(`Berhasil mengunggah ${newNodes.length} file`);
        const lastNode = newNodes[newNodes.length - 1];
        onNodeSelect(lastNode);
        onNodeOpen?.(lastNode);
      }

      if (fileUploadInputRef.current) {
        fileUploadInputRef.current.value = "";
      }
    },
    [nodes, selectedNode, onImportComplete, onNodeSelect, onNodeOpen],
  );

  return {
    panelRef,
    fileUploadInputRef,
    width,
    isResizing,
    sortBy,
    setSortBy,
    expandedFolders,
    folderCount,
    fileCount,
    settingsSelection,
    settingsSearch,
    setSettingsSearch,
    uploadAcceptFilter,
    handleOpenSettings,
    selectSettingsCatalogItem,
    handleResizeStart,
    expandAll,
    collapseAll,
    triggerUpload,
    handleFileUploadChange,
  };
}
