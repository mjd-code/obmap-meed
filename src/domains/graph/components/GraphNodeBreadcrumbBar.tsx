import { useMemo } from "react";
import { Folder, FileText, Image, Music, Video, BookOpen } from "lucide-react";
import { cn } from "@/global/utils";
import { useNodeStore } from "@/domains/graph/shared/stores/useNodeStore";
import type { Node } from "@/domains/graph/shared/utils/graph.types";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { getBreadcrumbPath } from "@/domains/graph/shared/utils/hierarchyTraversal";
import { useTranslation } from "@/global/i18n";

export interface NodeBreadcrumbItem {
  id: string;
  name: string;
  type: "folder" | "file" | "media" | "pdf";
  parentId: string | null;
  mediaType?: "image" | "audio" | "video" | "pdf" | "epub";
  content?: string;
  depth?: number;
  tags?: string[];
}

interface NodeBreadcrumbBarProps {
  node: NodeBreadcrumbItem;
  hasChanges?: boolean;
  isSaving?: boolean;
  onBreadcrumbClick?: (target: NodeBreadcrumbItem) => void;
}

const getNodeIcon = (node: NodeBreadcrumbItem) => {
  if (node.type === "folder")
    return <Folder className="w-4 h-4 text-warning" />;
  if (node.type === "media") {
    switch (node.mediaType) {
      case "image":
        return <Image className="w-4 h-4 text-success" />;
      case "audio":
        return <Music className="w-4 h-4 text-violet-500" />;
      case "video":
        return <Video className="w-4 h-4 text-danger" />;
      case "epub":
        return <BookOpen className="w-4 h-4 text-info" />;
    }
  }
  return <FileText className="w-4 h-4 text-primary" />;
};

export const NodeBreadcrumbBar = ({
  node,
  hasChanges = false,
  isSaving = false,
  onBreadcrumbClick,
}: NodeBreadcrumbBarProps) => {
  const { t } = useTranslation();
  const allNodes = useNodeStore((s) => s.nodes);

  const breadcrumbNodes = useMemo(() => {
    if (!node) return [];
    const matchedNode =
      allNodes.find((n) => n.id === node.id) ??
      ({
        id: node.id,
        name: node.name,
        content: node.content ?? "",
        type: node.type,
        parentId: node.parentId,
        depth: node.depth ?? 0,
        tags: node.tags ?? [],
        mediaType: node.mediaType,
      } satisfies Node);
    return getBreadcrumbPath(matchedNode, allNodes) as NodeBreadcrumbItem[];
  }, [node, allNodes]);

  const toStoreNode = (item: NodeBreadcrumbItem): Node =>
    useNodeStore.getState().nodes.find((n) => n.id === item.id) ?? {
      id: item.id,
      name: item.name,
      content: item.content ?? "",
      type: item.type,
      parentId: item.parentId,
      depth: item.depth ?? 0,
      tags: item.tags ?? [],
      mediaType: item.mediaType,
    };

  const defaultBreadcrumbClick = (targetNode: NodeBreadcrumbItem) => {
    if (targetNode.type === "folder") {
      useUIStore.getState().setActiveTool("files");
      useNodeStore.getState().setSelectedNode(toStoreNode(targetNode));
    } else {
      useNodeStore.getState().setSelectedNode(toStoreNode(targetNode));
      useWorkspaceStore.getState().openFile(targetNode.id, targetNode.name);
    }
  };

  const handleClick = (item: NodeBreadcrumbItem) => {
    if (onBreadcrumbClick) {
      onBreadcrumbClick(item);
    } else {
      defaultBreadcrumbClick(item);
    }
  };

  return (
    <div className="relative flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
      <div className="shrink-0">{getNodeIcon(node)}</div>

      {/* Breadcrumb Path dengan Gradien Pudar Halus */}
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap py-0.5 pr-8 text-xs font-mono text-muted-foreground scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {breadcrumbNodes.map((item, index) => {
            const isLast = index === breadcrumbNodes.length - 1;

            return (
              <span
                key={item.id}
                className="inline-flex shrink-0 items-center gap-1"
              >
                <button
                  type="button"
                  onClick={() => handleClick(item)}
                  className={cn(
                    "rounded px-1 py-0.5 transition-colors",
                    isLast
                      ? "font-medium text-foreground hover:bg-accent/40"
                      : "text-muted-foreground hover:bg-accent/40 hover:text-foreground hover:underline",
                  )}
                >
                  {item.name}
                </button>

                {!isLast && (
                  <span className="select-none text-muted-foreground/40">/</span>
                )}
              </span>
            );
          })}
        </nav>

        {/* OVERFLOW SHADOW */}
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background/95 via-background/70 to-transparent" />
      </div>

      {hasChanges && (
        <span className="sidra-text-xs text-warning/90 shrink-0">
          • {t("editor.unsavedChanges")}
        </span>
      )}
      {isSaving && (
        <span className="sidra-text-xs text-muted-foreground/70 shrink-0">
          {t("editor.saving")}
        </span>
      )}
    </div>
  );
};