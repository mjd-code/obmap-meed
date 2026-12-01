import { useState } from "react";
import { cn } from "@/global/utils";
import { EditorModeContractBar } from "@/domains/editor/components/EditorModeContractBar";
import { PropertiesPanel } from "@/domains/editor/components/EditorPropertiesPanel";
import type { EditorApi, EditorMode } from "@/domains/editor/shared/utils/editor.types";
import { FoldableMarkdown } from "@/domains/editor/components/EditorFoldableMarkdown";
import { FootnotePopover } from "@/domains/editor/components/EditorFootnotePopover";
import { EditorHoverPreviewCard } from "@/domains/editor/components/EditorHoverPreviewCard";
import { EditorFormatToolbar } from "@/domains/editor/components/EditorFormatToolbar";
import { EditorFloatingSelectionToolbar } from "@/domains/editor/components/EditorFloatingSelectionToolbar";
import { useEditorMarkdownViewController } from "@/domains/editor/shared/hooks/useEditorMarkdownViewController";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";

interface MarkdownViewProps {
  value: string;
  onChange: (next: string) => void;
  mode?: EditorMode;
  placeholder?: string;
  showToolbar?: boolean;
  showProperties?: boolean;
  hideReadingProperties?: boolean;
  backlinksCount?: number;
  splitPreviewOpen?: boolean;
  onToggleSplitPreview?: () => void;
  readOnlyPreview?: boolean;
  doubleClickToEdit?: boolean;
  onRequestEditAtLine?: (line: number, headingId?: string) => void;
  onToggleTaskCheckbox?: (taskIndex: number, nextChecked: boolean) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  onSave?: () => void;
  onApiReady?: (api: EditorApi | null) => void;
  className?: string;
  sideBySide?: boolean;
}

export const MarkdownView = ({
  value,
  onChange,
  mode = "live",
  placeholder,
  showToolbar = true,
  showProperties = false,
  hideReadingProperties = false,
  backlinksCount = 0,
  splitPreviewOpen = false,
  onToggleSplitPreview,
  readOnlyPreview = false,
  doubleClickToEdit = false,
  onRequestEditAtLine,
  onToggleTaskCheckbox,
  onWikilinkClick,
  onTagClick,
  onSave,
  onApiReady,
  className,
}: MarkdownViewProps) => {
  const primaryMode = useSidraConfigStore((s) => s.config.mode.primary_mode);
  const [studioLivePreviewOpen, setStudioLivePreviewOpen] = useState(false);
  const [studioFocusMode, setStudioFocusMode] = useState(false);

  const ctrl = useEditorMarkdownViewController({
    value,
    onChange,
    mode,
    placeholder,
    onWikilinkClick,
    onTagClick,
    onSave,
    onApiReady,
  });

  const isSplitPreviewActive =
    !ctrl.isReading && (splitPreviewOpen || (primaryMode === "studio" && studioLivePreviewOpen));

  const handleReadingDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ctrl.isReading || !doubleClickToEdit || readOnlyPreview || !onRequestEditAtLine) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest("button, a, input, textarea, select, pre, code, table, [data-footnote-label], .wikilink, .hashtag")
    ) {
      return;
    }
    const sectionHeading = target.closest("[data-heading-line]") as HTMLElement | null;
    const rawLine = sectionHeading?.getAttribute("data-heading-line");
    const line = rawLine ? Number(rawLine) : 1;
    onRequestEditAtLine(Number.isFinite(line) ? line : 1);
  };

  return (
    <div
      data-editor-workspace-mode={primaryMode}
      data-studio-focus-mode={studioFocusMode ? "true" : "false"}
      className={cn(
        "flex flex-col gap-2 w-full min-w-0 max-w-full",
        studioFocusMode && "max-w-2xl mx-auto",
        className,
      )}
    >
      {showProperties && (!ctrl.isReading || !hideReadingProperties) && (
        <EditorModeContractBar
          value={value}
          onChange={onChange}
          backlinksCount={backlinksCount}
          livePreviewOpen={isSplitPreviewActive}
          onToggleLivePreview={() => {
            if (onToggleSplitPreview) onToggleSplitPreview();
            else setStudioLivePreviewOpen((v) => !v);
          }}
          focusMode={studioFocusMode}
          onToggleFocusMode={() => setStudioFocusMode((v) => !v)}
        />
      )}

      {showProperties &&
        ctrl.toolbarSettings.showProperties &&
        !studioFocusMode &&
        (!ctrl.isReading || !hideReadingProperties) && (
          <PropertiesPanel value={value} onChange={onChange} />
        )}

      {!ctrl.isReading && showToolbar && ctrl.toolbarSettings.showToolbar && (
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 min-w-0 py-0.5 bg-background/85 backdrop-blur-sm">
          <div className="min-w-0 flex-1">
            <EditorFormatToolbar
              api={ctrl.api}
              groups={ctrl.toolbarSettings.groups}
            />
          </div>
        </div>
      )}

      {ctrl.editingPopover.isOpen && ctrl.editingPopover.virtualElement && (
        <FootnotePopover
          label={ctrl.editingPopover.label}
          initialText={ctrl.definitionsMap.get(ctrl.editingPopover.label) || ""}
          onSave={(newText) =>
            ctrl.handleSaveFootnote(ctrl.editingPopover.label, newText)
          }
          onJumpToSection={ctrl.handleJumpToCitation}
          open={ctrl.editingPopover.isOpen}
          onOpenChange={(open) =>
            ctrl.setEditingPopover((prev) => ({ ...prev, isOpen: open }))
          }
          virtualElement={ctrl.editingPopover.virtualElement}
        />
      )}

      {ctrl.isReading ? (
        <div
          onMouseOver={ctrl.handleSurfaceMouseOver}
          onMouseOut={ctrl.handleSurfaceMouseOut}
          onDoubleClick={handleReadingDoubleClick}
          data-testid="editor-reading-surface"
          className="prose-container min-h-[40vh] w-full min-w-0 max-w-full"
        >
          <FoldableMarkdown
            content={ctrl.cleanBody}
            definitionsMap={ctrl.definitionsMap}
            readOnly={true}
            onSaveFootnote={readOnlyPreview ? undefined : ctrl.handleSaveFootnote}
            onWikilinkClick={onWikilinkClick}
            onTagClick={onTagClick}
            onToggleTaskCheckbox={readOnlyPreview ? undefined : onToggleTaskCheckbox}
            onRequestEditAtLine={readOnlyPreview ? undefined : onRequestEditAtLine}
            resolveMediaEmbed={ctrl.resolveMediaEmbed}
          />
        </div>
      ) : (
        <div
          onMouseOver={ctrl.handleSurfaceMouseOver}
          onMouseOut={ctrl.handleSurfaceMouseOut}
          data-testid="editor-edit-surface"
          className={cn(
            "relative w-full min-w-0 max-w-full",
            isSplitPreviewActive && "grid grid-cols-1 lg:grid-cols-2 gap-4 items-start",
          )}
        >
          <div
            ref={ctrl.hostRef}
            className="min-h-[50vh] w-full min-w-0 max-w-full"
            onFocus={ctrl.handleFocusEditor}
          />
          <EditorFloatingSelectionToolbar
            view={ctrl.view}
            api={ctrl.api}
            enabled={!ctrl.isReading && ctrl.toolbarSettings.floatingToolbar}
          />
          {isSplitPreviewActive && (
            <div
              data-testid="studio-live-reader-preview"
              className="prose-container min-h-[50vh] rounded-xl border border-border/70 bg-card/50 p-4 overflow-x-hidden"
            >
              <FoldableMarkdown
                content={ctrl.cleanBody}
                definitionsMap={ctrl.definitionsMap}
                readOnly={true}
                onSaveFootnote={ctrl.handleSaveFootnote}
                onWikilinkClick={onWikilinkClick}
                onTagClick={onTagClick}
                onToggleTaskCheckbox={onToggleTaskCheckbox}
                resolveMediaEmbed={ctrl.resolveMediaEmbed}
              />
            </div>
          )}
        </div>
      )}

      {ctrl.hoverPreview && (
        <EditorHoverPreviewCard
          preview={ctrl.hoverPreview.data}
          rect={ctrl.hoverPreview.rect}
          onMouseEnter={ctrl.handleCardMouseEnter}
          onMouseLeave={ctrl.handleCardMouseLeave}
          onOpenWikilink={
            onWikilinkClick
              ? (target) => {
                  ctrl.dismissHoverPreview();
                  onWikilinkClick(target);
                }
              : undefined
          }
        />
      )}
    </div>
  );
};

export const EditorMarkdownView = MarkdownView;
