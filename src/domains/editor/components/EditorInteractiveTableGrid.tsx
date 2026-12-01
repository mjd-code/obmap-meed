import React from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/global/utils";
import type { TableData } from "@/domains/editor/shared/utils/tableTypes";
import type { IndexedTableRow } from "@/domains/editor/shared/hooks/useEditorInteractiveTableController";
import { EditorTableColumnHeader } from "@/domains/editor/components/EditorTableColumnHeader";
import { EditorTableCellContent } from "@/domains/editor/components/EditorTableCellContent";
import { EditorTableEditableCell } from "@/domains/editor/components/EditorTableEditableCell";
import { useTranslation } from "@/global/i18n";

interface EditorInteractiveTableGridProps {
  containerRef: React.RefObject<HTMLDivElement>;
  data: TableData;
  displayRows: IndexedTableRow[];
  colWidths: number[];
  autoMinWidths: number[];
  isManualSizing: boolean;
  manualTotalWidth: number;
  rowHeights: number[];
  pinnedColIndex: number | null;
  wrapStates: boolean[];
  sortState: { colIndex: number; direction: "asc" | "desc" } | null;
  density: "comfortable" | "compact";
  readOnly: boolean;
  scrollOverflow: { left: boolean; right: boolean };
  definitionsMap?: Map<string, string>;
  onSaveFootnote?: (label: string, newText: string) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  onToggleHeaderSort: (cIdx: number) => void;
  onSort: (cIdx: number, dir: "asc" | "desc") => void;
  onTogglePin: (cIdx: number) => void;
  onToggleWrap: (cIdx: number) => void;
  onAddColumn: (targetIndex: number) => void;
  onAlign: (cIdx: number, alignment: "left" | "center" | "right") => void;
  onDuplicateColumn: (cIdx: number) => void;
  onDeleteColumn: (cIdx: number) => void;
  onColumnNameChange: (cIdx: number, name: string) => void;
  onStartColResize: (cIdx: number, e: React.PointerEvent) => void;
  onResetAutoWidths: () => void;
  onCellChange: (rIdx: number, cIdx: number, val: string) => void;
  onDeleteRow: (rIdx: number) => void;
}

export const EditorInteractiveTableGrid: React.FC<EditorInteractiveTableGridProps> = ({
  containerRef,
  data,
  displayRows,
  colWidths,
  autoMinWidths,
  isManualSizing,
  manualTotalWidth,
  rowHeights,
  pinnedColIndex,
  wrapStates,
  sortState,
  density,
  readOnly,
  scrollOverflow,
  definitionsMap,
  onSaveFootnote,
  onWikilinkClick,
  onTagClick,
  onToggleHeaderSort,
  onSort,
  onTogglePin,
  onToggleWrap,
  onAddColumn,
  onAlign,
  onDuplicateColumn,
  onDeleteColumn,
  onColumnNameChange,
  onStartColResize,
  onResetAutoWidths,
  onCellChange,
  onDeleteRow,
}) => {
  const { t } = useTranslation();
  const cellPad = density === "compact" ? "px-2.5 py-1.5" : "px-3 py-2";

  const navigateCell = (
    fromDisplayRow: number,
    fromCol: number,
    rowDelta: number,
    colDelta: number,
  ) => {
    const colCount = data.columns.length;
    const rowCount = displayRows.length;
    if (colCount === 0 || rowCount === 0) return;
    let nextCol = fromCol + colDelta;
    let nextRow = fromDisplayRow + rowDelta;
    if (nextCol >= colCount) {
      nextCol = 0;
      nextRow += 1;
    } else if (nextCol < 0) {
      nextCol = colCount - 1;
      nextRow -= 1;
    }
    if (nextRow < 0 || nextRow >= rowCount) return;
    const origRow = displayRows[nextRow].originalIndex;
    requestAnimationFrame(() => {
      containerRef.current
        ?.querySelector<HTMLElement>(`[data-table-cell="${origRow}-${nextCol}"]`)
        ?.click();
    });
  };

  const manualTableStyle: React.CSSProperties = isManualSizing
    ? { width: `${manualTotalWidth + (readOnly ? 0 : 36)}px`, minWidth: "100%" }
    : { width: "100%" };

  return (
    <div className="relative">
      {scrollOverflow.left && (
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-5 z-20 bg-gradient-to-r from-background/85 to-transparent" />
      )}
      {scrollOverflow.right && (
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-5 z-20 bg-gradient-to-l from-background/85 to-transparent" />
      )}
      <div
        ref={containerRef}
        className="w-full max-w-full overflow-x-auto overscroll-x-contain scrollbar-thin scrollbar-thumb-muted-foreground/20"
      >
        <table
          data-table-sizing={isManualSizing ? "manual" : "auto"}
          style={manualTableStyle}
          className={cn(
            "border-collapse sidra-text-xs sm:sidra-text-sm select-text",
            isManualSizing ? "table-fixed" : "table-auto",
          )}
        >
          {isManualSizing && (
            <colgroup>
              {data.columns.map((_, cIdx) => (
                <col key={cIdx} style={{ width: `${colWidths[cIdx] || 140}px` }} />
              ))}
              {!readOnly && <col style={{ width: "36px" }} />}
            </colgroup>
          )}

          <thead className="bg-muted/35 border-b border-border/50 font-semibold text-foreground select-none">
            <tr>
              {data.columns.map((col, cIdx) => (
                <EditorTableColumnHeader
                  key={col.id || cIdx}
                  col={col}
                  colIndex={cIdx}
                  columnsCount={data.columns.length}
                  readOnly={readOnly}
                  isPinned={pinnedColIndex === cIdx}
                  isWrapped={wrapStates[cIdx] ?? true}
                  isManualSizing={isManualSizing}
                  autoMinWidth={autoMinWidths[cIdx] || 88}
                  sortState={sortState}
                  definitionsMap={definitionsMap}
                  onSaveFootnote={onSaveFootnote}
                  onWikilinkClick={onWikilinkClick}
                  onTagClick={onTagClick}
                  onToggleHeaderSort={onToggleHeaderSort}
                  onSort={onSort}
                  onTogglePin={onTogglePin}
                  onToggleWrap={onToggleWrap}
                  onAddColumn={onAddColumn}
                  onAlign={onAlign}
                  onDuplicateColumn={onDuplicateColumn}
                  onDeleteColumn={onDeleteColumn}
                  onColumnNameChange={onColumnNameChange}
                  onStartColResize={onStartColResize}
                  onResetAutoWidths={onResetAutoWidths}
                />
              ))}

              {!readOnly && (
                <th className="w-9 px-1 py-1.5 text-center align-middle border-l border-border/30">
                  <button
                    type="button"
                    onClick={() => onAddColumn(data.columns.length)}
                    className="opacity-60 hover:opacity-100 text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted/50 cursor-pointer"
                    title={t("editor.tableAddCol")}
                    aria-label={t("editor.tableAddCol")}
                  >
                    <Plus className="w-3.5 h-3.5 mx-auto" />
                  </button>
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-border/25">
            {displayRows.map(({ row, originalIndex }, displayIdx) => (
              <tr
                key={originalIndex}
                style={{ minHeight: `${rowHeights[originalIndex] || 36}px` }}
                className="even:bg-muted/10 hover:bg-muted/20 transition-colors relative group/row"
              >
                {row.map((cellVal, cIdx) => {
                  const isPinned = pinnedColIndex === cIdx;
                  const isWrapped = wrapStates[cIdx] ?? true;
                  const col = data.columns[cIdx];

                  return (
                    <td
                      key={cIdx}
                      className={cn(
                        cellPad,
                        "border-r border-border/25 last:border-r-0 align-top relative",
                        col?.alignment === "center" && "text-center",
                        col?.alignment === "right" && "text-right",
                        isPinned &&
                          "sticky left-0 z-10 bg-background/95 backdrop-blur shadow-[2px_0_6px_rgba(0,0,0,0.06)]",
                      )}
                    >
                      {readOnly ? (
                        <div
                          className={cn(
                            "text-foreground/95 leading-relaxed select-text",
                            isWrapped
                              ? "whitespace-normal [overflow-wrap:break-word]"
                              : "whitespace-nowrap truncate",
                          )}
                        >
                          <EditorTableCellContent
                            text={cellVal}
                            definitionsMap={definitionsMap}
                            onSaveFootnote={onSaveFootnote}
                            onWikilinkClick={onWikilinkClick}
                            onTagClick={onTagClick}
                          />
                        </div>
                      ) : (
                        <EditorTableEditableCell
                          rowIndex={originalIndex}
                          colIndex={cIdx}
                          value={cellVal}
                          isWrapped={isWrapped}
                          definitionsMap={definitionsMap}
                          onSaveFootnote={onSaveFootnote}
                          onWikilinkClick={onWikilinkClick}
                          onTagClick={onTagClick}
                          onCommit={(val) => onCellChange(originalIndex, cIdx, val)}
                          onNavigateCell={(rDelta, cDelta) =>
                            navigateCell(displayIdx, cIdx, rDelta, cDelta)
                          }
                        />
                      )}
                    </td>
                  );
                })}

                {!readOnly && (
                  <td className="relative w-9 px-1 py-1 text-center align-middle border-l border-border/25">
                    <button
                      type="button"
                      onClick={() => onDeleteRow(originalIndex)}
                      aria-label={t("editor.tableDeleteRow", { num: originalIndex + 1 })}
                      className="opacity-100 md:opacity-0 md:group-hover/row:opacity-100 focus-visible:opacity-100 text-muted-foreground/70 hover:text-destructive hover:bg-destructive/10 rounded p-1 transition-opacity cursor-pointer"
                      title={t("editor.tableDeleteRow", { num: originalIndex + 1 })}
                    >
                      <X className="w-3.5 h-3.5 mx-auto" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
