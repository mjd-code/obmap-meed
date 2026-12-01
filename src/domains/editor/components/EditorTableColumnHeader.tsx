import React, { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/global/utils";
import type { TableColumn } from "@/domains/editor/shared/utils/tableTypes";
import { EditorTableColumnHeaderMenu } from "@/domains/editor/components/EditorTableColumnHeaderMenu";
import { EditorTableCellContent } from "@/domains/editor/components/EditorTableCellContent";
import { useTranslation } from "@/global/i18n";

interface EditorTableColumnHeaderProps {
  col: TableColumn;
  colIndex: number;
  columnsCount: number;
  readOnly: boolean;
  isPinned: boolean;
  isWrapped: boolean;
  isManualSizing: boolean;
  autoMinWidth: number;
  sortState: { colIndex: number; direction: "asc" | "desc" } | null;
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
}

export const EditorTableColumnHeader: React.FC<EditorTableColumnHeaderProps> = ({
  col,
  colIndex,
  columnsCount,
  readOnly,
  isPinned,
  isWrapped,
  isManualSizing,
  autoMinWidth,
  sortState,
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
}) => {
  const { t } = useTranslation();
  const [renaming, setRenaming] = useState(false);

  const renderSortIcon = () => {
    if (!sortState || sortState.colIndex !== colIndex) {
      return <ArrowUpDown className="w-3 h-3 opacity-35 group-hover/th:opacity-80 shrink-0" />;
    }
    return sortState.direction === "asc" ? (
      <ArrowUp className="w-3 h-3 text-primary shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-primary shrink-0" />
    );
  };

  return (
    <th
      style={!isManualSizing ? { minWidth: `${autoMinWidth || 88}px` } : undefined}
      className={cn(
        "px-3 py-2 border-r border-border/30 last:border-r-0 relative group/th text-left font-semibold align-middle",
        col.alignment === "center" && "text-center",
        col.alignment === "right" && "text-right",
        isPinned &&
          "sticky left-0 z-20 bg-background/95 backdrop-blur shadow-[2px_0_6px_rgba(0,0,0,0.08)]",
      )}
    >
      <div className="flex items-center justify-between gap-1 min-w-0">
        {!readOnly && renaming ? (
          <input
            type="text"
            autoFocus
            defaultValue={col.name}
            data-testid={`table-header-input-${colIndex}`}
            onBlur={(e) => {
              if (e.target.value !== col.name) onColumnNameChange(colIndex, e.target.value);
              setRenaming(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault();
                if (e.key === "Enter" && e.currentTarget.value !== col.name) {
                  onColumnNameChange(colIndex, e.currentTarget.value);
                }
                setRenaming(false);
              }
            }}
            className="flex-1 min-w-0 bg-background/85 ring-1 ring-primary/60 font-semibold text-foreground focus:outline-none rounded px-1 py-0.5 sidra-text-xs"
          />
        ) : (
          <button
            type="button"
            onClick={() => (readOnly ? onToggleHeaderSort(colIndex) : setRenaming(true))}
            className={cn(
              "flex-1 min-w-0 flex items-center gap-1.5 text-left font-semibold text-foreground hover:text-primary transition-colors cursor-pointer",
              col.alignment === "center" && "justify-center text-center",
              col.alignment === "right" && "justify-end text-right",
            )}
          >
            <span className="[overflow-wrap:break-word] leading-snug">
              <EditorTableCellContent
                text={col.name}
                definitionsMap={definitionsMap}
                onSaveFootnote={onSaveFootnote}
                onWikilinkClick={onWikilinkClick}
                onTagClick={onTagClick}
              />
            </span>
            {readOnly && renderSortIcon()}
          </button>
        )}

        <EditorTableColumnHeaderMenu
          colIndex={colIndex}
          readOnly={readOnly}
          columnsCount={columnsCount}
          isPinned={isPinned}
          isWrapped={isWrapped}
          onSort={onSort}
          onTogglePin={onTogglePin}
          onToggleWrap={onToggleWrap}
          onAddColumn={onAddColumn}
          onAlign={onAlign}
          onDuplicateColumn={onDuplicateColumn}
          onDeleteColumn={onDeleteColumn}
        />
      </div>

      <div
        data-testid="table-col-resize-handle"
        title={t("editor.tableResizeHint")}
        onPointerDown={(e) => onStartColResize(colIndex, e)}
        onDoubleClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onResetAutoWidths();
        }}
        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-primary/50 transition-colors z-10"
      />
    </th>
  );
};
