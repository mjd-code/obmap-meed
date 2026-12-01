import { DocumentWorkbench } from "@/domains/editor/components/DocumentWorkbench";
import type { Backlink } from "@/domains/graph/components/GraphNodeBacklinksSection";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";
import type { EditorMode } from "@/domains/editor/shared/utils/editor.types";

type Node = GraphPanelNode;

interface NodePanelProps {
  node: Node | null;
  leafId?: string;
  leafMode?: EditorMode;
  onLeafModeChange?: (mode: EditorMode) => void;
  nodePath?: string;
  onClose: () => void;
  onUpdate: (node: Node) => void;
  onDelete: (nodeId: string) => void;
  backlinks?: Backlink[];
  onWikilinkClick?: (target: string) => void;
  onBacklinkClick?: (nodeId: string) => void;
  onTagClick?: (tag: string) => void;
  autoSaveDelay?: number;
  onBreadcrumbClick?: (target: Node) => void;
}

/**
 * Compatibility facade preserving existing `NodePanel` consumers while
 * delegating the full document workbench to `src/domains/editor/`.
 */
export const NodePanel = (props: NodePanelProps) => {
  return <DocumentWorkbench {...props} />;
};
