import { useMemo } from "react";
import { DocumentWorkbench } from "@/domains/editor/components/DocumentWorkbench";
import { useNodeStore } from "@/global/stores";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import type { WorkspaceLeaf } from "@/domains/workspace/shared/utils/workspace.types";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useMetadataVersion } from "@/domains/metadata/shared/hooks/useMetadataCache";
import { useTranslation } from "@/global/i18n";
import {
  deleteNodeAction,
  getBacklinksForNode,
  handleTagClick,
  handleWikilinkClick,
  updateNodeAction,
} from "@/domains/workspace/shared/api/workspaceActions";

export default function MarkdownLeaf({
  leaf,
  isActive = true,
}: {
  leaf: WorkspaceLeaf;
  isActive?: boolean;
}) {
  const { t } = useTranslation();
  const nodes = useNodeStore((s) => s.nodes);
  const getNodePath = useNodeStore((s) => s.getNodePath);
  const setSelectedNode = useNodeStore((s) => s.setSelectedNode);
  const closeLeaf = useWorkspaceStore((s) => s.closeLeaf);
  const setLeafMode = useWorkspaceStore((s) => s.setLeafMode);

  const { user, session } = useAuth();
  const isAuthenticated = !!user && !!session;
  const metadataVersion = useMetadataVersion();

  const node = nodes.find((n) => n.id === leaf.view.nodeId) ?? null;

  const backlinks = useMemo(() => {
    if (!node) return [];
    return getBacklinksForNode(node, nodes, getNodePath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node, nodes, getNodePath, metadataVersion]);

  if (!node) {
    return (
      <div className="h-full flex items-center justify-center sidra-text-sm text-muted-foreground">
        {t("editor.noteUnavailable")}
      </div>
    );
  }

  const handleBreadcrumbClick = (target: (typeof nodes)[number]) => {
    setSelectedNode(target);
    useWorkspaceStore.getState().openFile(target.id, target.name);
  };

  return (
    <div className="w-full h-full min-h-0">
      <DocumentWorkbench
        node={node}
        leafId={leaf.id}
        isActive={isActive}
        leafMode={leaf.view.mode}
        onLeafModeChange={(mode) => setLeafMode(leaf.id, mode)}
        nodePath={getNodePath(node.id)}
        onClose={() => closeLeaf(leaf.id)}
        onUpdate={(updated) => updateNodeAction(updated, isAuthenticated)}
        onDelete={(nodeId) => deleteNodeAction(nodeId, isAuthenticated)}
        backlinks={backlinks}
        onWikilinkClick={handleWikilinkClick}
        onBacklinkClick={(nodeId) => {
          const target = nodes.find((n) => n.id === nodeId);
          if (target) {
            setSelectedNode(target);
            useWorkspaceStore.getState().openFile(target.id, target.name);
          }
        }}
        onTagClick={handleTagClick}
        onBreadcrumbClick={handleBreadcrumbClick}
      />
    </div>
  );
}
