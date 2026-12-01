import { useState } from "react";
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen, Link2 } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import type { DerivedTreeNode } from "@/domains/dashboard/shared/utils/dashboardTelemetry";
import type { DeepExplorerItem } from "@/domains/workspace/shared/utils/deepExplorerTypes";

interface DashboardDerivedTreeViewProps {
  tree: readonly DerivedTreeNode[];
  onSelectNote: (item: DeepExplorerItem) => void;
}

interface TreeBranchProps {
  nodes: readonly DerivedTreeNode[];
  level: number;
  expandedIds: ReadonlySet<string>;
  onToggleFolder: (id: string) => void;
  onSelectNote: (item: DeepExplorerItem) => void;
}

function TreeBranch({
  nodes,
  level,
  expandedIds,
  onToggleFolder,
  onSelectNote,
}: TreeBranchProps) {
  return (
    <>
      {nodes.map((node) => {
        const isFolder = node.kind === "folder";
        const isExpanded = expandedIds.has(node.id);
        return (
          <div key={node.id} role="none">
            <button
              type="button"
              role="treeitem"
              aria-level={level}
              aria-expanded={isFolder ? isExpanded : undefined}
              onClick={() => {
                if (isFolder) onToggleFolder(node.id);
                else if (node.item) onSelectNote(node.item);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" && isFolder && !isExpanded) {
                  e.preventDefault();
                  onToggleFolder(node.id);
                } else if (e.key === "ArrowLeft" && isFolder && isExpanded) {
                  e.preventDefault();
                  onToggleFolder(node.id);
                }
              }}
              style={{ paddingLeft: `${12 + (level - 1) * 18}px` }}
              className="w-full text-left pr-3 py-2 flex items-center justify-between gap-2 rounded-lg hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                {isFolder ? (
                  <>
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    )}
                    {isExpanded ? (
                      <FolderOpen className="h-4 w-4 text-warning shrink-0" />
                    ) : (
                      <Folder className="h-4 w-4 text-warning shrink-0" />
                    )}
                  </>
                ) : (
                  <>
                    <span className="w-3.5 shrink-0" />
                    <FileText className="h-4 w-4 text-info shrink-0" />
                  </>
                )}
                <span className="text-xs font-medium text-foreground truncate">{node.name}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isFolder ? (
                  <Badge variant="secondary" className="sidra-text-2xs">
                    {node.totalNotesCount} catatan
                  </Badge>
                ) : (
                  node.item && (
                    <>
                      <Badge variant="outline" className="sidra-text-2xs capitalize">
                        {node.item.epistemicStatus}
                      </Badge>
                      <span className="sidra-text-2xs text-info inline-flex items-center gap-0.5 font-mono">
                        <Link2 className="h-3 w-3" /> {node.item.backlinks.length}
                      </span>
                    </>
                  )
                )}
              </div>
            </button>

            {isFolder && isExpanded && node.children.length > 0 && (
              <div role="group">
                <TreeBranch
                  nodes={node.children}
                  level={level + 1}
                  expandedIds={expandedIds}
                  onToggleFolder={onToggleFolder}
                  onSelectNote={onSelectNote}
                />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

/** Accessible hierarchical Derived `Tree` view for exploring vault `.md` notes by folder. */
export function DashboardDerivedTreeView({
  tree,
  onSelectNote,
}: DashboardDerivedTreeViewProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(tree.filter((n) => n.kind === "folder").map((n) => n.id)),
  );

  const toggleFolder = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (tree.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
        Tidak ada struktur folder atau catatan yang dapat ditampilkan pada pohon ini.
      </div>
    );
  }

  return (
    <div
      role="tree"
      aria-label="Pohon Pengetahuan Vault"
      className="rounded-2xl border border-border/80 bg-card p-2 space-y-0.5"
    >
      <TreeBranch
        nodes={tree}
        level={1}
        expandedIds={expandedIds}
        onToggleFolder={toggleFolder}
        onSelectNote={onSelectNote}
      />
    </div>
  );
}
