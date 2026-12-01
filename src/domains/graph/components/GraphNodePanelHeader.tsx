import { Button } from "@/global/ui/button";
import {
  Trash2,
  Save,
  BookOpen,
  Clock,
  Link2,
  MoreHorizontal,
  Maximize,
  Minimize,
  PenLine,
  Network,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/global/ui/dropdown-menu";
import { NodeBreadcrumbBar } from "@/domains/graph/components/GraphNodeBreadcrumbBar";
import { SharePopover } from "@/domains/collaboration/components/SharePopover";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { sidebarDockRegistry } from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";
import { useUIStore } from "@/global/stores";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";

interface GraphNodePanelHeaderProps {
  node: GraphPanelNode;
  content: string;
  hasChanges: boolean;
  isSaving: boolean;
  layoutMode: "wide" | "narrow";
  editorMode: "editor" | "reading";
  historyStatus?: { canUndo: boolean; canRedo: boolean };
  onBreadcrumbClick?: (target: GraphPanelNode) => void;
  onContentRestore: (restoredContent: string) => void;
  onToggleLayoutMode: () => void;
  onToggleEditorMode: () => void;
  onCopyEmbedLink: () => void;
  onOpenInGraph: () => void;
  onSave: () => void;
  onDelete: () => void;
  onRefreshHistoryStatus?: () => void;
}

export function GraphNodePanelHeader({
  node,
  content: _content,
  hasChanges,
  isSaving,
  layoutMode,
  editorMode,
  onBreadcrumbClick,
  onContentRestore: _onContentRestore,
  onToggleLayoutMode,
  onToggleEditorMode,
  onCopyEmbedLink,
  onOpenInGraph,
  onSave,
  onDelete,
}: GraphNodePanelHeaderProps) {
  return (
    <div className="flex items-center justify-between px-3 sm:px-4 py-2 border-b border-border/40 bg-muted/10 gap-2 shrink-0">
      <NodeBreadcrumbBar
        node={node}
        hasChanges={hasChanges}
        isSaving={isSaving}
        onBreadcrumbClick={
          onBreadcrumbClick
            ? (target) => onBreadcrumbClick(target as GraphPanelNode)
            : undefined
        }
      />

      <div className="flex items-center gap-1.5 shrink-0">
        {node.type === "file" && (
          <Button
            type="button"
            variant={editorMode === "reading" ? "secondary" : "ghost"}
            size="sm"
            onClick={onToggleEditorMode}
            aria-pressed={editorMode === "reading"}
            aria-label={editorMode === "editor" ? "Beralih ke Mode Baca" : "Beralih ke Mode Sunting"}
            title={editorMode === "editor" ? "Buka Mode Baca" : "Buka Mode Sunting"}
            className="h-7 px-2 gap-1.5 text-xs"
          >
            {editorMode === "editor" ? (
              <>
                <BookOpen className="w-3.5 h-3.5 text-primary" />
                <span className="hidden sm:inline">Baca</span>
              </>
            ) : (
              <>
                <PenLine className="w-3.5 h-3.5 text-primary" />
                <span className="hidden sm:inline">Sunting</span>
              </>
            )}
          </Button>
        )}

        {(node.type === "file" || node.type === "folder") && (
          <SharePopover
            nodeId={node.id}
            scope="node"
            triggerClassName="h-7 px-2 gap-1.5 text-xs text-muted-foreground hover:text-primary"
          />
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground rounded transition-colors"
              title="Pengaturan Tampilan & Berkas"
              aria-label="Pengaturan Tampilan dan Berkas"
            >
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 shadow-lg">
            {node.type === "file" && (
              <>
                <DropdownMenuItem
                  data-testid="document-version-history-item"
                  onClick={() => {
                    const cfg = useSidraConfigStore.getState().config;
                    const side = sidebarDockRegistry.getSideForPanel("vcs", cfg);
                    useUIStore.getState().openVersionHistory({ scope: "note", side });
                  }}
                  className="text-xs gap-2 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  <span>Version history</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel className="sidra-text-2xs uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1">
              Tampilan &amp; Format
            </DropdownMenuLabel>

            <DropdownMenuItem onClick={onToggleLayoutMode} className="text-xs">
              {layoutMode === "wide" ? (
                <>
                  <Minimize className="w-3.5 h-3.5 mr-2" />
                  <span>Lebar Sempit</span>
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5 mr-2" />
                  <span>Lebar Penuh</span>
                </>
              )}
            </DropdownMenuItem>

            <DropdownMenuSeparator />
            <DropdownMenuLabel className="sidra-text-2xs uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1">
              Aksi Dokumen
            </DropdownMenuLabel>

            {node.type === "media" && (
              <DropdownMenuItem onClick={onCopyEmbedLink} className="text-xs">
                <Link2 className="w-3.5 h-3.5 mr-2" />
                Salin Tautan Embed
              </DropdownMenuItem>
            )}

            <DropdownMenuItem onClick={onOpenInGraph} className="text-xs cursor-pointer">
              <Network className="w-3.5 h-3.5 mr-2 text-primary" />
              <span>Buka di Tab Graph</span>
            </DropdownMenuItem>

            <DropdownMenuItem onClick={onSave} disabled={!hasChanges} className="text-xs">
              <Save className="w-3.5 h-3.5 mr-2" />
              Simpan Perubahan
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={onDelete}
              className="text-xs text-destructive focus:text-destructive cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 mr-2" />
              Hapus Dokumen
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
