import React from "react";
import { Plus } from "lucide-react";
import { cn } from "@/global/utils";
import type { TableData } from "@/domains/editor/shared/utils/tableTypes";
import { useEditorInteractiveTableController } from "@/domains/editor/shared/hooks/useEditorInteractiveTableController";
import { EditorInteractiveTableToolbar } from "@/domains/editor/components/EditorInteractiveTableToolbar";
import { EditorInteractiveTableGrid } from "@/domains/editor/components/EditorInteractiveTableGrid";
import { EditorTableCellContent } from "@/domains/editor/components/EditorTableCellContent";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/global/ui/dialog";
import { useTranslation } from "@/global/i18n";

interface InteractiveTableProps {
  initialMarkdown?: string;
  tableData?: TableData;
  readOnly?: boolean;
  onChange?: (newMarkdown: string) => void;
  definitionsMap?: Map<string, string>;
  onSaveFootnote?: (label: string, newText: string) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  className?: string;
  isModalInstance?: boolean;
}

export const InteractiveTable: React.FC<InteractiveTableProps> = ({
  initialMarkdown = "",
  tableData: propTableData,
  readOnly = false,
  onChange,
  definitionsMap,
  onSaveFootnote,
  onWikilinkClick,
  onTagClick,
  className,
  isModalInstance = false,
}) => {
  const { t } = useTranslation();
  const ctrl = useEditorInteractiveTableController({
    initialMarkdown,
    tableData: propTableData,
    readOnly,
    onChange,
  });

  const renderMobileCards = () => (
    <div data-testid="table-mobile-cards" className="p-2.5 space-y-2.5 sm:hidden">
      {ctrl.displayRows.map(({ row, originalIndex }) => (
        <div
          key={originalIndex}
          className="rounded-lg border border-border/60 bg-background/75 p-2.5 space-y-1.5"
        >
          {ctrl.data.columns.map((col, cIdx) => (
            <div key={col.id || cIdx} className="grid grid-cols-[minmax(84px,34%)_1fr] gap-2 items-baseline sidra-text-xs">
              <span className="font-semibold text-muted-foreground break-words">
                {col.name}
              </span>
              <div className="text-foreground break-words min-w-0 leading-relaxed">
                <EditorTableCellContent
                  text={row[cIdx] ?? ""}
                  definitionsMap={definitionsMap}
                  onSaveFootnote={onSaveFootnote}
                  onWikilinkClick={onWikilinkClick}
                  onTagClick={onTagClick}
                />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <div
      data-testid="interactive-table-card"
      className={cn(
        "my-4 w-full not-prose rounded-xl border border-border/65 bg-card/45 overflow-hidden shadow-xs group/table",
        className,
      )}
    >
      <EditorInteractiveTableToolbar
        totalRows={ctrl.data.rows.length}
        visibleRows={ctrl.displayRows.length}
        totalCols={ctrl.data.columns.length}
        searchOpen={ctrl.searchOpen}
        searchQuery={ctrl.searchQuery}
        allWrapped={ctrl.allWrapped}
        density={ctrl.density}
        mobileCardView={ctrl.mobileCardView}
        isExpanded={isModalInstance}
        hasActiveSort={ctrl.sortState !== null}
        isManualSizing={ctrl.isManualSizing}
        onToggleSearch={() => ctrl.setSearchOpen((v) => !v)}
        onSearchChange={ctrl.setSearchQuery}
        onToggleWrapAll={ctrl.toggleAllWrap}
        onToggleDensity={() =>
          ctrl.setDensity((d) => (d === "comfortable" ? "compact" : "comfortable"))
        }
        onToggleMobileCardView={() => ctrl.setMobileCardView((v) => !v)}
        onResetAutoWidths={ctrl.resetAutoWidths}
        onCopyMarkdown={ctrl.copyAsMarkdown}
        onCopyCsv={ctrl.copyAsCsv}
        onClearSort={ctrl.clearSort}
        onToggleExpand={
          isModalInstance ? undefined : () => ctrl.setExpandedOpen(true)
        }
      />

      {ctrl.mobileCardView ? (
        renderMobileCards()
      ) : (
        <EditorInteractiveTableGrid
          containerRef={ctrl.containerRef}
          data={ctrl.data}
          displayRows={ctrl.displayRows}
          colWidths={ctrl.colWidths}
          autoMinWidths={ctrl.autoMinWidths}
          isManualSizing={ctrl.isManualSizing}
          manualTotalWidth={ctrl.manualTotalWidth}
          rowHeights={ctrl.rowHeights}
          pinnedColIndex={ctrl.pinnedColIndex}
          wrapStates={ctrl.wrapStates}
          sortState={ctrl.sortState}
          density={ctrl.density}
          readOnly={readOnly}
          scrollOverflow={ctrl.scrollOverflow}
          definitionsMap={definitionsMap}
          onSaveFootnote={onSaveFootnote}
          onWikilinkClick={onWikilinkClick}
          onTagClick={onTagClick}
          onToggleHeaderSort={ctrl.toggleHeaderSort}
          onSort={ctrl.handleSort}
          onTogglePin={ctrl.togglePin}
          onToggleWrap={ctrl.toggleWrap}
          onAddColumn={ctrl.handleAddColumn}
          onAlign={ctrl.handleAlign}
          onDuplicateColumn={ctrl.handleDuplicateColumn}
          onDeleteColumn={ctrl.handleDeleteColumn}
          onColumnNameChange={ctrl.handleColumnNameChange}
          onStartColResize={ctrl.handleStartColResize}
          onResetAutoWidths={ctrl.resetAutoWidths}
          onCellChange={ctrl.handleCellChange}
          onDeleteRow={ctrl.handleDeleteRow}
        />
      )}

      {!readOnly && (
        <div className="px-2.5 py-1.5 border-t border-border/40 bg-muted/15 text-left">
          <button
            type="button"
            onClick={ctrl.handleAddRow}
            className="sidra-text-xs text-muted-foreground hover:text-foreground font-medium px-2 py-1 rounded hover:bg-muted/40 transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5 opacity-80" />
            <span>{t("editor.tableAddRow")}</span>
          </button>
        </div>
      )}

      {!isModalInstance && ctrl.expandedOpen && (
        <Dialog open={ctrl.expandedOpen} onOpenChange={ctrl.setExpandedOpen}>
          <DialogContent
            aria-describedby={undefined}
            className="max-w-[95vw] w-[95vw] max-h-[88vh] flex flex-col p-4 overflow-hidden"
          >
            <DialogHeader className="shrink-0">
              <DialogTitle className="sidra-text-sm">
                {t("editor.tableRowsCols", {
                  rows: ctrl.data.rows.length,
                  cols: ctrl.data.columns.length,
                })}
              </DialogTitle>
            </DialogHeader>
            <div className="flex-1 min-h-0 overflow-auto">
              <InteractiveTable
                tableData={ctrl.data}
                readOnly={readOnly}
                onChange={onChange}
                definitionsMap={definitionsMap}
                onSaveFootnote={onSaveFootnote}
                onWikilinkClick={onWikilinkClick}
                onTagClick={onTagClick}
                isModalInstance
                className="my-0"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
