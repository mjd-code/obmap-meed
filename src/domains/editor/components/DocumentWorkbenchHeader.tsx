import {
  Clock,
  Copy,
  Eye,
  Link2,
  MoreHorizontal,
  Network,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/global/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/global/ui/dropdown-menu";
import { NodeBreadcrumbBar } from "@/domains/graph/components/GraphNodeBreadcrumbBar";
import { useUIStore } from "@/global/stores";
import { SharePopover } from "@/domains/collaboration/components/SharePopover";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { sidebarDockRegistry } from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";
import { DocumentModeSwitcher } from "@/domains/editor/components/DocumentModeSwitcher";
import { ReaderQuickPreferencesPopover } from "@/domains/editor/components/ReaderQuickPreferencesPopover";
import { DocumentOutlineDrawer } from "@/domains/editor/components/DocumentOutlineDrawer";
import type { EditorMode } from "@/domains/editor/shared/utils/editor.types";
import type { HeadingNode } from "@/domains/editor/shared/utils/headingTree";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";
import { useTranslation } from "@/global/i18n";

interface DocumentWorkbenchHeaderProps {
  node: GraphPanelNode;
  content: string;
  hasChanges: boolean;
  isSaving: boolean;
  activeMode: EditorMode;
  layoutWidth: "readable" | "wide";
  splitPreviewOpen: boolean;
  readOnlyPreview?: boolean;
  headings: readonly HeadingNode[];
  activeHeadingId: string | null;
  outlineOpen: boolean;
  onOutlineOpenChange: (open: boolean) => void;
  onSelectHeading: (h: HeadingNode) => void;
  onBreadcrumbClick?: (target: GraphPanelNode) => void;
  onContentRestore: (restoredContent: string) => void;
  onSelectMode: (mode: EditorMode) => void;
  onToggleSplitPreview: () => void;
  onToggleLayoutWidth: () => void;
  onOpenFind: () => void;
  onCopyMarkdown: () => void;
  onCopyEmbedLink: () => void;
  onOpenInGraph: () => void;
  onSave: () => void;
  onDelete: () => void;
}

export function DocumentWorkbenchHeader({
  node,
  content: _content,
  hasChanges,
  isSaving,
  activeMode,
  layoutWidth: _layoutWidth,
  splitPreviewOpen,
  readOnlyPreview = false,
  headings,
  activeHeadingId,
  outlineOpen,
  onOutlineOpenChange,
  onSelectHeading,
  onBreadcrumbClick,
  onContentRestore: _onContentRestore,
  onSelectMode,
  onToggleSplitPreview,
  onToggleLayoutWidth: _onToggleLayoutWidth,
  onOpenFind,
  onCopyMarkdown,
  onCopyEmbedLink,
  onOpenInGraph,
  onSave,
  onDelete,
}: DocumentWorkbenchHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between px-2.5 sm:px-4 py-1.5 min-h-[44px] sm:min-h-[40px] border-b border-border/50 bg-background/90 backdrop-blur-md gap-2 shrink-0">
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

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {node.type === "file" && !readOnlyPreview && (
          <DocumentModeSwitcher
            activeMode={activeMode}
            splitPreviewOpen={splitPreviewOpen}
            onSelectMode={onSelectMode}
            onToggleSplitPreview={onToggleSplitPreview}
          />
        )}

        {node.type === "file" && <ReaderQuickPreferencesPopover />}

        {node.type === "file" && (
          <DocumentOutlineDrawer
            headings={headings}
            activeHeadingId={activeHeadingId}
            open={outlineOpen}
            onOpenChange={onOutlineOpenChange}
            onSelectHeading={onSelectHeading}
          />
        )}

        {node.type === "file" && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-testid="document-find-trigger"
            onClick={onOpenFind}
            className="hidden sm:inline-flex h-9 w-9 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground"
            title={t("editor.findInNote")}
            aria-label={t("editor.findInNote")}
          >
            <Search className="w-3.5 h-3.5" />
          </Button>
        )}

        {(node.type === "file" || node.type === "folder") && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-testid="preview-as-public-trigger"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("sidra-open-public-preview", {
                    detail: {
                      nodeId: node.id,
                      scope: node.type === "folder" ? "folder" : "note",
                    },
                  }),
                )
              }
              className="hidden sm:inline-flex h-9 w-9 sm:h-7 sm:w-7 text-muted-foreground hover:text-primary"
              title="Preview as Public"
              aria-label="Preview as Public"
            >
              <Eye className="w-3.5 h-3.5" />
            </Button>
            <SharePopover nodeId={node.id} scope="node" />
          </>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-testid="document-more-menu"
              className="h-9 w-9 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground rounded transition-colors"
              title={t("editor.moreActions")}
              aria-label={t("editor.moreActions")}
            >
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 shadow-lg sidra-text-xs">
            <DropdownMenuLabel className="sidra-text-2xs uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1">
              {t("editor.displaySection")}
            </DropdownMenuLabel>

            {node.type === "file" && (
              <DropdownMenuItem onClick={onOpenFind} className="sm:hidden gap-2 cursor-pointer">
                <Search className="w-3.5 h-3.5" />
                <span>{t("editor.findInNote")}</span>
              </DropdownMenuItem>
            )}

            <DropdownMenuLabel className="sidra-text-2xs uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1">
              {t("editor.documentSection")}
            </DropdownMenuLabel>

            {node.type === "file" && (
              <DropdownMenuItem
                data-testid="document-version-history-item"
                onClick={() => {
                  const cfg = useSidraConfigStore.getState().config;
                  const side = sidebarDockRegistry.getSideForPanel("vcs", cfg);
                  useUIStore.getState().openVersionHistory({ scope: "note", side });
                }}
                className="gap-2 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5 text-primary" />
                <span>Version history</span>
              </DropdownMenuItem>
            )}

            {node.type === "file" && <DropdownMenuSeparator />}

            {node.type === "file" && (
              <DropdownMenuItem onClick={onCopyMarkdown} className="gap-2 cursor-pointer">
                <Copy className="w-3.5 h-3.5" />
                <span>{t("editor.copyMarkdown")}</span>
              </DropdownMenuItem>
            )}

            {node.type === "media" && (
              <DropdownMenuItem onClick={onCopyEmbedLink} className="gap-2 cursor-pointer">
                <Link2 className="w-3.5 h-3.5" />
                <span>{t("editor.copyEmbedLink")}</span>
              </DropdownMenuItem>
            )}

            <DropdownMenuItem onClick={onOpenInGraph} className="gap-2 cursor-pointer">
              <Network className="w-3.5 h-3.5 text-primary" />
              <span>{t("editor.openInGraph")}</span>
            </DropdownMenuItem>

            <DropdownMenuItem onClick={onSave} disabled={!hasChanges} className="gap-2 cursor-pointer">
              <Save className="w-3.5 h-3.5" />
              <span>{t("editor.saveChanges")}</span>
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={onDelete}
              className="gap-2 text-destructive focus:text-destructive cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t("editor.deleteDocument")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
