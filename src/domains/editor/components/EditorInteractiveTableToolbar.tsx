import React from "react";
import {
  Columns3,
  Copy,
  Download,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Rows3,
  Search,
  Table2,
  WrapText,
  X,
} from "lucide-react";
import { Button } from "@/global/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/global/ui/dropdown-menu";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface EditorInteractiveTableToolbarProps {
  totalRows: number;
  visibleRows: number;
  totalCols: number;
  searchOpen: boolean;
  searchQuery: string;
  allWrapped: boolean;
  density: "comfortable" | "compact";
  mobileCardView: boolean;
  isExpanded: boolean;
  hasActiveSort: boolean;
  isManualSizing: boolean;
  onToggleSearch: () => void;
  onSearchChange: (q: string) => void;
  onToggleWrapAll: () => void;
  onToggleDensity: () => void;
  onToggleMobileCardView: () => void;
  onResetAutoWidths: () => void;
  onCopyMarkdown: () => void;
  onCopyCsv: () => void;
  onClearSort: () => void;
  onToggleExpand?: () => void;
}

export const EditorInteractiveTableToolbar: React.FC<
  EditorInteractiveTableToolbarProps
> = ({
  totalRows,
  visibleRows,
  totalCols,
  searchOpen,
  searchQuery,
  allWrapped,
  density,
  mobileCardView,
  isExpanded,
  hasActiveSort,
  isManualSizing,
  onToggleSearch,
  onSearchChange,
  onToggleWrapAll,
  onToggleDensity,
  onToggleMobileCardView,
  onResetAutoWidths,
  onCopyMarkdown,
  onCopyCsv,
  onClearSort,
  onToggleExpand,
}) => {
  const { t } = useTranslation();
  const isFiltered = searchQuery.trim().length > 0;

  return (
    <div
      data-testid="interactive-table-toolbar"
      className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-muted/25 border-b border-border/50"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="sidra-text-2xs font-mono text-muted-foreground whitespace-nowrap">
          {isFiltered
            ? t("editor.tableFilteredRows", { visible: visibleRows, total: totalRows })
            : t("editor.tableRowsCols", { rows: totalRows, cols: totalCols })}
        </span>

        {hasActiveSort && (
          <button
            type="button"
            onClick={onClearSort}
            className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-1.5 py-0.5 sidra-text-2xs text-primary hover:bg-primary/20 transition-colors"
            title={t("editor.tableClearSort")}
          >
            <span>{t("editor.tableClearSort")}</span>
            <X className="w-3 h-3" />
          </button>
        )}

        {(searchOpen || isFiltered) ? (
          <div className="relative flex items-center">
            <Search className="w-3 h-3 text-muted-foreground absolute left-2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t("editor.tableSearchPlaceholder")}
              data-testid="table-search-input"
              className="h-6 w-32 sm:w-44 rounded-md border border-border/60 bg-background/80 pl-6 pr-6 sidra-text-2xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary/60"
            />
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                onToggleSearch();
              }}
              aria-label={t("editor.findClose")}
              className="absolute right-1 p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleSearch}
            data-testid="table-search-toggle"
            className="h-6 w-6 text-muted-foreground hover:text-foreground"
            title={t("editor.tableSearchPlaceholder")}
            aria-label={t("editor.tableSearchPlaceholder")}
          >
            <Search className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isManualSizing && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onResetAutoWidths}
            data-testid="table-autofit-btn"
            className="h-6 w-6 text-primary hover:text-primary"
            title={t("editor.tableAutoFitCols")}
            aria-label={t("editor.tableAutoFitCols")}
          >
            <Columns3 className="w-3.5 h-3.5" />
          </Button>
        )}

        <Button
          type="button"
          variant={allWrapped ? "secondary" : "ghost"}
          size="icon"
          onClick={onToggleWrapAll}
          aria-pressed={allWrapped}
          data-testid="table-wrap-toggle"
          className="h-6 w-6 text-muted-foreground hover:text-foreground"
          title={allWrapped ? t("editor.tableUnwrapText") : t("editor.tableWrapText")}
          aria-label={allWrapped ? t("editor.tableUnwrapText") : t("editor.tableWrapText")}
        >
          <WrapText className={cn("w-3.5 h-3.5", allWrapped && "text-primary")} />
        </Button>

        <Button
          type="button"
          variant={density === "compact" ? "secondary" : "ghost"}
          size="icon"
          onClick={onToggleDensity}
          aria-pressed={density === "compact"}
          data-testid="table-density-toggle"
          className="h-6 w-6 text-muted-foreground hover:text-foreground"
          title={
            density === "compact"
              ? t("editor.tableComfortableDensity")
              : t("editor.tableCompactDensity")
          }
          aria-label={
            density === "compact"
              ? t("editor.tableComfortableDensity")
              : t("editor.tableCompactDensity")
          }
        >
          <Rows3 className={cn("w-3.5 h-3.5", density === "compact" && "text-primary")} />
        </Button>

        <Button
          type="button"
          variant={mobileCardView ? "secondary" : "ghost"}
          size="icon"
          onClick={onToggleMobileCardView}
          aria-pressed={mobileCardView}
          data-testid="table-mobile-card-toggle"
          className="sm:hidden h-6 w-6 text-muted-foreground hover:text-foreground"
          title={mobileCardView ? t("editor.tableGridView") : t("editor.tableCardView")}
          aria-label={mobileCardView ? t("editor.tableGridView") : t("editor.tableCardView")}
        >
          {mobileCardView ? <Table2 className="w-3.5 h-3.5 text-primary" /> : <LayoutGrid className="w-3.5 h-3.5" />}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-testid="table-copy-menu"
              className="h-6 w-6 text-muted-foreground hover:text-foreground"
              title={t("editor.tableCopyMd")}
              aria-label={t("editor.tableCopyMd")}
            >
              <Copy className="w-3.5 h-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 sidra-text-xs">
            <DropdownMenuItem onClick={onCopyMarkdown} data-testid="table-copy-md-btn" className="gap-2 cursor-pointer">
              <Copy className="w-3.5 h-3.5 opacity-75" />
              <span>{t("editor.tableCopyMd")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onCopyCsv} data-testid="table-copy-csv-btn" className="gap-2 cursor-pointer">
              <Download className="w-3.5 h-3.5 opacity-75" />
              <span>{t("editor.tableCopyCsv")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {onToggleExpand && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleExpand}
            data-testid="table-expand-toggle"
            className="h-6 w-6 text-muted-foreground hover:text-foreground"
            title={isExpanded ? t("editor.tableCloseExpand") : t("editor.tableExpand")}
            aria-label={isExpanded ? t("editor.tableCloseExpand") : t("editor.tableExpand")}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </Button>
        )}
      </div>
    </div>
  );
};
