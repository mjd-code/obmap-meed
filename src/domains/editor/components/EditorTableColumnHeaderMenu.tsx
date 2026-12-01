import React from "react";
import {
  ArrowUpAZ,
  ArrowDownZA,
  ArrowLeft,
  ArrowRight,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Copy,
  Trash2,
  Pin,
  WrapText,
  MoreVertical,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/global/ui/dropdown-menu";
import { useTranslation } from "@/global/i18n";

interface EditorTableColumnHeaderMenuProps {
  colIndex: number;
  readOnly: boolean;
  columnsCount: number;
  isPinned: boolean;
  isWrapped: boolean;
  onSort: (colIndex: number, direction: "asc" | "desc") => void;
  onTogglePin: (colIndex: number) => void;
  onToggleWrap: (colIndex: number) => void;
  onAddColumn: (targetIndex: number) => void;
  onAlign: (colIndex: number, alignment: "left" | "center" | "right") => void;
  onDuplicateColumn: (colIndex: number) => void;
  onDeleteColumn: (colIndex: number) => void;
}

export const EditorTableColumnHeaderMenu: React.FC<
  EditorTableColumnHeaderMenuProps
> = ({
  colIndex,
  readOnly,
  columnsCount,
  isPinned,
  isWrapped,
  onSort,
  onTogglePin,
  onToggleWrap,
  onAddColumn,
  onAlign,
  onDuplicateColumn,
  onDeleteColumn,
}) => {
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground/75 hover:bg-muted/80 hover:text-foreground opacity-100 md:opacity-0 md:group-hover/th:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
          title={t("editor.tableColOptions", { num: colIndex + 1 })}
          aria-label={t("editor.tableColOptions", { num: colIndex + 1 })}
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-52 p-1 sidra-text-xs backdrop-blur-md"
      >
        <DropdownMenuItem
          className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
          onClick={() => onSort(colIndex, "asc")}
        >
          <ArrowUpAZ className="w-3.5 h-3.5 opacity-70" />
          <span>{t("editor.tableSortAsc")}</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
          onClick={() => onSort(colIndex, "desc")}
        >
          <ArrowDownZA className="w-3.5 h-3.5 opacity-70" />
          <span>{t("editor.tableSortDesc")}</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="my-0.5" />

        <DropdownMenuItem
          className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
          onClick={() => onTogglePin(colIndex)}
        >
          <Pin className="w-3.5 h-3.5 opacity-70" />
          <span>
            {isPinned ? t("editor.tableUnfreezeCol") : t("editor.tableFreezeCol")}
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
          onClick={() => onToggleWrap(colIndex)}
        >
          <WrapText className="w-3.5 h-3.5 opacity-70" />
          <span>
            {isWrapped ? t("editor.tableUnwrapText") : t("editor.tableWrapText")}
          </span>
        </DropdownMenuItem>

        {!readOnly && (
          <>
            <DropdownMenuSeparator className="my-0.5" />
            <DropdownMenuItem
              className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
              onClick={() => onAddColumn(colIndex)}
            >
              <ArrowLeft className="w-3.5 h-3.5 opacity-70" />
              <span>{t("editor.tableAddColLeft")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
              onClick={() => onAddColumn(colIndex + 1)}
            >
              <ArrowRight className="w-3.5 h-3.5 opacity-70" />
              <span>{t("editor.tableAddColRight")}</span>
            </DropdownMenuItem>

            <DropdownMenuSeparator className="my-0.5" />
            <DropdownMenuItem
              className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
              onClick={() => onAlign(colIndex, "left")}
            >
              <AlignLeft className="w-3.5 h-3.5 opacity-70" />
              <span>{t("editor.tableAlignLeft")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
              onClick={() => onAlign(colIndex, "center")}
            >
              <AlignCenter className="w-3.5 h-3.5 opacity-70" />
              <span>{t("editor.tableAlignCenter")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
              onClick={() => onAlign(colIndex, "right")}
            >
              <AlignRight className="w-3.5 h-3.5 opacity-70" />
              <span>{t("editor.tableAlignRight")}</span>
            </DropdownMenuItem>

            <DropdownMenuSeparator className="my-0.5" />
            <DropdownMenuItem
              className="py-1.5 px-2 sidra-text-xs gap-2 cursor-pointer"
              onClick={() => onDuplicateColumn(colIndex)}
            >
              <Copy className="w-3.5 h-3.5 opacity-70" />
              <span>{t("editor.tableDuplicateCol")}</span>
            </DropdownMenuItem>

            {columnsCount > 1 && (
              <DropdownMenuItem
                className="py-1.5 px-2 sidra-text-xs gap-2 text-destructive focus:text-destructive cursor-pointer"
                onClick={() => onDeleteColumn(colIndex)}
              >
                <Trash2 className="w-3.5 h-3.5 opacity-70" />
                <span>{t("editor.tableDeleteCol")}</span>
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
