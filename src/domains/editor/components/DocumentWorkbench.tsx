import { useEffect, useId } from "react";
import { Textarea } from "@/global/ui/textarea";
import { setMobileEditorEditing } from "@/global/hooks/useVisualViewport";
import { MarkdownView } from "@/domains/editor/components/EditorMarkdownView";
import { DocumentWorkbenchHeader } from "@/domains/editor/components/DocumentWorkbenchHeader";
import { ReadingProgressBar } from "@/domains/editor/components/ReadingProgressBar";
import { DocumentFindBar } from "@/domains/editor/components/DocumentFindBar";
import { DocumentTitleHeader } from "@/domains/editor/components/DocumentTitleHeader";
import { MobileReadingActionFab } from "@/domains/editor/components/MobileReadingActionFab";
import { MobileEditAccessoryBar } from "@/domains/editor/components/MobileEditAccessoryBar";
import { cn } from "@/global/utils";
import { useTranslation } from "@/global/i18n";
import { NodeMediaPreview } from "@/domains/graph/components/GraphNodeMediaPreview";
import {
  NodeBacklinksSection,
  type Backlink,
} from "@/domains/graph/components/GraphNodeBacklinksSection";
import { FolderOverviewEditor } from "@/domains/graph/components/GraphFolderOverviewEditor";
import { NodeCitationsSection } from "@/domains/graph/components/GraphNodeCitationsSection";
import type { GraphPanelNode } from "@/domains/graph/shared/hooks/useGraphNodePanelController";
import type { EditorMode } from "@/domains/editor/shared/utils/editor.types";
import { useDocumentWorkbenchController } from "@/domains/editor/shared/hooks/useDocumentWorkbenchController";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { AcademyEditorStudyDock } from "@/domains/workspace/components/AcademyEditorStudyDock";
import { StudyQuickRecallPanel } from "@/domains/workspace/components/StudyQuickRecallPanel";
import { useAcademyTreeStore } from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import { NoteHistoryDiffPreview } from "@/domains/vcs/components/NoteHistoryDiffPreview";

export interface DocumentWorkbenchProps {
  node: GraphPanelNode | null;
  leafId?: string;
  isActive?: boolean;
  leafMode?: EditorMode;
  onLeafModeChange?: (mode: EditorMode) => void;
  nodePath?: string;
  onClose: () => void;
  onUpdate: (node: GraphPanelNode) => void;
  onDelete: (nodeId: string) => void;
  backlinks?: Backlink[];
  onWikilinkClick?: (target: string) => void;
  onBacklinkClick?: (nodeId: string) => void;
  onTagClick?: (tag: string) => void;
  autoSaveDelay?: number;
  onBreadcrumbClick?: (target: GraphPanelNode) => void;
}

export const DocumentWorkbench = ({
  node,
  leafId,
  isActive = true,
  leafMode,
  onLeafModeChange,
  onClose,
  onUpdate,
  onDelete,
  backlinks = [],
  onWikilinkClick,
  onBacklinkClick,
  onTagClick,
  autoSaveDelay,
  onBreadcrumbClick,
}: DocumentWorkbenchProps) => {
  const { t } = useTranslation();
  useAcademyTreeStore((s) => s.statuses);
  useSidraConfigStore((s) => s.config.academy.conditioning_mode);
  const evaluateNodeAccess = useAcademyTreeStore((s) => s.evaluateNodeAccess);
  const academyAccess = node?.type === "file" ? evaluateNodeAccess(node.id) : null;
  const readOnlyPreview = Boolean(academyAccess?.readOnlyPreview);

  const ctrl = useDocumentWorkbenchController({
    node,
    leafId,
    leafMode,
    readOnlyPreview,
    onLeafModeChange,
    onClose,
    onUpdate,
    onDelete,
    autoSaveDelay,
  });

  const fallbackSourceId = useId();
  const mobileEditingSourceId = leafId ?? fallbackSourceId;
  const isReading = ctrl.activeMode === "reading";
  const showWide = ctrl.layoutWidth === "wide" || ctrl.splitPreviewOpen;
  const isEditingNote = Boolean(
    isActive && node && node.type === "file" && !isReading && !readOnlyPreview,
  );

  useEffect(() => {
    setMobileEditorEditing(isEditingNote, mobileEditingSourceId);
    return () => setMobileEditorEditing(false, mobileEditingSourceId);
  }, [isEditingNote, mobileEditingSourceId]);

  if (!node) return null;

  return (
    <div
      data-testid="document-workbench"
      data-document-mode={ctrl.activeMode}
      data-document-width={ctrl.layoutWidth}
      className="relative w-full h-full min-h-0 flex flex-col bg-background"
    >
      <DocumentWorkbenchHeader
        node={node}
        content={ctrl.content}
        hasChanges={ctrl.hasChanges}
        isSaving={ctrl.isSaving}
        activeMode={ctrl.activeMode}
        layoutWidth={ctrl.layoutWidth}
        splitPreviewOpen={ctrl.splitPreviewOpen}
        readOnlyPreview={readOnlyPreview}
        headings={ctrl.headings}
        activeHeadingId={ctrl.activeHeadingId}
        outlineOpen={ctrl.outlineOpen}
        onOutlineOpenChange={ctrl.setOutlineOpen}
        onSelectHeading={ctrl.handleSelectHeading}
        onBreadcrumbClick={onBreadcrumbClick}
        onContentRestore={ctrl.handleContentRestore}
        onSelectMode={(mode) => ctrl.switchMode(mode)}
        onToggleSplitPreview={() => {
          if (isReading) ctrl.switchMode("live");
          ctrl.setSplitPreviewOpen((v) => !v);
        }}
        onToggleLayoutWidth={ctrl.handleToggleLayoutWidth}
        onOpenFind={ctrl.handleOpenFind}
        onCopyMarkdown={ctrl.handleCopyMarkdown}
        onCopyEmbedLink={ctrl.copyEmbedLink}
        onOpenInGraph={ctrl.handleOpenInGraph}
        onSave={() => ctrl.handleSave(false)}
        onDelete={ctrl.handleDelete}
      />

      {node.type === "file" && (
        <ReadingProgressBar
          progress={ctrl.scrollProgress}
          visible={isReading && ctrl.showReadingProgress && ctrl.isScrollable}
        />
      )}

      {node.type === "file" && isReading && (
        <DocumentFindBar
          open={ctrl.findOpen}
          onClose={() => ctrl.setFindOpen(false)}
          scrollContainerRef={ctrl.scrollContainerRef}
        />
      )}

      {ctrl.isInspectingHistory && ctrl.activeHistoryPreview ? (
        <NoteHistoryDiffPreview
          preview={{ ...ctrl.activeHistoryPreview, contentCurrent: ctrl.content }}
          onClose={ctrl.clearHistoryPreview}
          onRestore={ctrl.handleRestorePreviewedVersion}
        />
      ) : (
      <div
        ref={ctrl.scrollContainerRef}
        data-testid="document-scroll-container"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent"
      >
        <div
          style={{
            maxWidth: showWide
              ? undefined
              : "min(100%, var(--sidra-prose-max-width, 72ch))",
          }}
          className={cn(
            "mx-auto transition-all duration-200 w-full min-w-0 px-4 sm:px-8 pt-4 sm:pt-6",
            isReading ? "pb-24" : "pb-[40vh] lg:pb-32",
          )}
        >
          <DocumentTitleHeader
            name={ctrl.name}
            content={ctrl.content}
            nodeType={node.type}
            nodeTags={node.tags}
            isReading={isReading}
            readOnlyPreview={readOnlyPreview}
            onNameChange={ctrl.setName}
            onEnterTitle={() =>
              window.dispatchEvent(new CustomEvent("sidra-editor-focus-body"))
            }
            onTagClick={onTagClick}
            onRequestEditProperties={() => ctrl.switchMode("live")}
          />

          {(node.type === "media" || node.type === "pdf") && node.dataUrl && (
            <div className="mb-8">
              <NodeMediaPreview
                node={{
                  ...node,
                  mediaType: node.mediaType ?? (node.type === "pdf" ? "pdf" : undefined),
                }}
                onOpenCompanionNote={ctrl.handleOpenCompanionNote}
                onCaptureAnchor={ctrl.handleCaptureMediaAnchor}
                onIndexedEpub={ctrl.handleIndexedEpub}
              />
            </div>
          )}

          {node.type === "file" && (
            <div className="flex-1 min-h-0 flex flex-col">
              {academyAccess?.isAcademyNode && academyAccess.sealedByGate ? (
                <AcademyEditorStudyDock nodeId={node.id} position="gate" />
              ) : (
                <>
                  {academyAccess?.isAcademyNode && (
                    <AcademyEditorStudyDock nodeId={node.id} position="header" />
                  )}
                  <StudyQuickRecallPanel
                    nodeId={node.id}
                    content={ctrl.content}
                    backlinksCount={backlinks.length}
                  />
                  <MarkdownView
                    value={ctrl.content}
                    onChange={readOnlyPreview ? () => {} : ctrl.setContent}
                    showProperties={!readOnlyPreview}
                    hideReadingProperties={true}
                    backlinksCount={backlinks.length}
                    mode={ctrl.activeMode}
                    splitPreviewOpen={ctrl.splitPreviewOpen}
                    onToggleSplitPreview={() => ctrl.setSplitPreviewOpen((v) => !v)}
                    readOnlyPreview={readOnlyPreview}
                    doubleClickToEdit={ctrl.doubleClickToEdit}
                    onRequestEditAtLine={ctrl.handleRequestEditAtLine}
                    onToggleTaskCheckbox={ctrl.handleToggleTaskCheckbox}
                    placeholder={t("editor.emptyNoteCta")}
                    onWikilinkClick={onWikilinkClick}
                    onTagClick={onTagClick}
                    onSave={() => !readOnlyPreview && ctrl.handleSave(false)}
                    onApiReady={ctrl.setEditorApi}
                  />
                  {academyAccess?.isAcademyNode && (
                    <AcademyEditorStudyDock nodeId={node.id} position="footer" />
                  )}
                </>
              )}
            </div>
          )}

          {node.type === "folder" && (
            <FolderOverviewEditor
              folderNode={node}
              onUpdateFolder={onUpdate}
              onDeleteFolder={onDelete}
            />
          )}

          {node.type === "media" && (
            <Textarea
              value={ctrl.content}
              onChange={(e) => ctrl.setContent(e.target.value)}
              placeholder={t("editor.mediaNotesPlaceholder")}
              className="w-full min-h-[150px] bg-transparent border-none shadow-none resize-none sidra-text-sm leading-relaxed placeholder:text-muted-foreground/35 focus:outline-none focus-visible:ring-0 px-1 py-2 scrollbar-thin scrollbar-thumb-muted-foreground/20"
            />
          )}

          {(node.type === "file" || node.type === "media") && (
            <NodeCitationsSection
              content={ctrl.content || node.content || ""}
              onContentChange={ctrl.setContent}
              onChange={ctrl.setContent}
              onCitationClick={ctrl.handleCitationClick}
            />
          )}

          {(node.type === "file" || node.type === "media") && (
            <NodeBacklinksSection
              backlinks={backlinks}
              onBacklinkClick={onBacklinkClick || (() => {})}
            />
          )}
        </div>
      </div>
      )}

      {node.type === "file" && !ctrl.isInspectingHistory && (
        <MobileReadingActionFab
          visible={isReading && !readOnlyPreview}
          hiddenOnScroll={ctrl.scrollDirection === "down"}
          onEdit={() => ctrl.switchMode("live")}
        />
      )}

      {node.type === "file" && (
        <MobileEditAccessoryBar
          visible={!isReading && !readOnlyPreview}
          api={ctrl.editorApi}
          onDone={() => ctrl.switchMode("reading")}
        />
      )}
    </div>
  );
};
