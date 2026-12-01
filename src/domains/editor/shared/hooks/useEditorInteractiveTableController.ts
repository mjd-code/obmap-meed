import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { toast } from "sonner";
import { TableData, TableColumn } from "@/domains/editor/shared/utils/tableTypes";
import {
  computeAutoColumnMinWidths,
  computeSmartColumnWidths,
  parseMarkdownTable,
  stringifyMarkdownTable,
  stripMarkdownCellSyntax,
  tableDataToCsv,
} from "@/domains/editor/shared/utils/tableParser";

interface CachedTableLayout {
  manualColWidths: number[] | null;
  wrapStates: boolean[];
  pinnedColIndex: number | null;
}

const tableLayoutCache = new Map<string, CachedTableLayout>();

function getTableCacheKey(data: TableData): string {
  return `${data.columns.map((c) => c.name).join("|")}::${data.columns.length}`;
}

function compareTableCells(a: string, b: string, direction: "asc" | "desc"): number {
  const valA = stripMarkdownCellSyntax(a || "");
  const valB = stripMarkdownCellSyntax(b || "");
  return direction === "asc"
    ? valA.localeCompare(valB, undefined, { numeric: true, sensitivity: "base" })
    : valB.localeCompare(valA, undefined, { numeric: true, sensitivity: "base" });
}
import { useTranslation } from "@/global/i18n";

interface UseEditorInteractiveTableControllerProps {
  initialMarkdown?: string;
  tableData?: TableData;
  readOnly?: boolean;
  onChange?: (newMarkdown: string) => void;
}

export interface IndexedTableRow {
  row: string[];
  originalIndex: number;
}

export function useEditorInteractiveTableController({
  initialMarkdown = "",
  tableData: propTableData,
  readOnly = false,
  onChange,
}: UseEditorInteractiveTableControllerProps) {
  const { t } = useTranslation();

  const [data, setData] = useState<TableData>(() => {
    if (propTableData) return propTableData;
    const parsed = parseMarkdownTable(initialMarkdown);
    return (
      parsed || {
        columns: [
          { id: "col_1", name: "Header 1", alignment: "left" },
          { id: "col_2", name: "Header 2", alignment: "left" },
        ],
        rows: [["", ""]],
      }
    );
  });

  const cachedLayout = tableLayoutCache.get(getTableCacheKey(data));

  const [manualColWidths, setManualColWidths] = useState<number[] | null>(() =>
    cachedLayout?.manualColWidths?.length === data.columns.length
      ? cachedLayout.manualColWidths
      : null,
  );
  const [rowHeights, setRowHeights] = useState<number[]>(() => data.rows.map(() => 36));
  const [pinnedColIndex, setPinnedColIndex] = useState<number | null>(
    () => cachedLayout?.pinnedColIndex ?? null,
  );
  const [wrapStates, setWrapStates] = useState<boolean[]>(() =>
    cachedLayout?.wrapStates?.length === data.columns.length
      ? cachedLayout.wrapStates
      : data.columns.map((c) => c.wrap ?? true),
  );
  const [sortState, setSortState] = useState<{
    colIndex: number;
    direction: "asc" | "desc";
  } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [mobileCardView, setMobileCardView] = useState(false);
  const [expandedOpen, setExpandedOpen] = useState(false);
  const [scrollOverflow, setScrollOverflow] = useState({ left: false, right: false });

  const containerRef = useRef<HTMLDivElement>(null);
  const lastEmittedMdRef = useRef<string>(initialMarkdown);

  useEffect(() => {
    tableLayoutCache.set(getTableCacheKey(data), {
      manualColWidths,
      wrapStates,
      pinnedColIndex,
    });
  }, [data, manualColWidths, wrapStates, pinnedColIndex]);

  useEffect(() => {
    if (propTableData) {
      setData(propTableData);
      setRowHeights(propTableData.rows.map(() => 36));
      setWrapStates(propTableData.columns.map((c) => c.wrap ?? true));
      return;
    }
    if (initialMarkdown && initialMarkdown !== lastEmittedMdRef.current) {
      lastEmittedMdRef.current = initialMarkdown;
      const reparsed = parseMarkdownTable(initialMarkdown);
      if (reparsed) {
        setData(reparsed);
        setRowHeights(reparsed.rows.map(() => 36));
        setWrapStates((prev) =>
          prev.length === reparsed.columns.length
            ? prev
            : reparsed.columns.map((c) => c.wrap ?? true),
        );
        setManualColWidths((prev) =>
          prev && prev.length === reparsed.columns.length ? prev : null,
        );
      }
    }
  }, [propTableData, initialMarkdown]);

  const updateScrollOverflow = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 4) {
      setScrollOverflow({ left: false, right: false });
      return;
    }
    setScrollOverflow({
      left: el.scrollLeft > 4,
      right: el.scrollLeft < maxScroll - 4,
    });
  }, []);

  const autoMinWidths = useMemo(() => computeAutoColumnMinWidths(data), [data]);
  const isManualSizing = manualColWidths !== null;
  const colWidths = useMemo(
    () => manualColWidths ?? computeSmartColumnWidths(data),
    [manualColWidths, data],
  );
  const manualTotalWidth = useMemo(
    () => (manualColWidths ? manualColWidths.reduce((acc, w) => acc + w, 0) : 0),
    [manualColWidths],
  );

  const resetAutoWidths = useCallback(() => {
    setManualColWidths(null);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    updateScrollOverflow();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateScrollOverflow);
      ro.observe(el);
    }
    el.addEventListener("scroll", updateScrollOverflow, { passive: true });
    return () => {
      ro?.disconnect();
      el.removeEventListener("scroll", updateScrollOverflow);
    };
  }, [updateScrollOverflow, data, colWidths, manualColWidths, mobileCardView]);

  const emitChange = useCallback(
    (nextData: TableData) => {
      setData(nextData);
      const nextMd = stringifyMarkdownTable(nextData);
      lastEmittedMdRef.current = nextMd;
      onChange?.(nextMd);
    },
    [onChange],
  );

  const handleSort = (colIndex: number, direction: "asc" | "desc") => {
    if (readOnly) {
      setSortState({ colIndex, direction });
      return;
    }
    const sortedRows = [...data.rows].sort((a, b) =>
      compareTableCells(a[colIndex] || "", b[colIndex] || "", direction),
    );
    setSortState({ colIndex, direction });
    emitChange({ ...data, rows: sortedRows });
  };

  const toggleHeaderSort = (colIndex: number) => {
    if (!sortState || sortState.colIndex !== colIndex) {
      handleSort(colIndex, "asc");
    } else if (sortState.direction === "asc") {
      handleSort(colIndex, "desc");
    } else {
      setSortState(null);
    }
  };

  const clearSort = () => setSortState(null);

  const displayRows: IndexedTableRow[] = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const indexed = data.rows.map((row, originalIndex) => ({ row, originalIndex }));
    const filtered = query
      ? indexed.filter(({ row }) =>
          row.some(
            (cell) =>
              cell.toLowerCase().includes(query) ||
              stripMarkdownCellSyntax(cell).toLowerCase().includes(query),
          ),
        )
      : indexed;

    if (!sortState) return filtered;
    return [...filtered].sort((a, b) =>
      compareTableCells(
        a.row[sortState.colIndex] || "",
        b.row[sortState.colIndex] || "",
        sortState.direction,
      ),
    );
  }, [data.rows, searchQuery, sortState]);

  const togglePin = (colIndex: number) => {
    setPinnedColIndex((prev) => (prev === colIndex ? null : colIndex));
  };

  const toggleWrap = (colIndex: number) => {
    setWrapStates((prev) => {
      const next = [...prev];
      next[colIndex] = !next[colIndex];
      return next;
    });
  };

  const allWrapped = wrapStates.length > 0 && wrapStates.every(Boolean);
  const toggleAllWrap = () => {
    const nextVal = !allWrapped;
    setWrapStates(data.columns.map(() => nextVal));
  };

  const handleAddColumn = (targetIndex: number) => {
    if (readOnly) return;
    const colNum = data.columns.length + 1;
    const newCol: TableColumn = {
      id: `col_${Date.now()}`,
      name: `Column ${colNum}`,
      alignment: "left",
    };
    const nextCols = [...data.columns];
    nextCols.splice(targetIndex, 0, newCol);
    const nextRows = data.rows.map((row) => {
      const cells = [...row];
      cells.splice(targetIndex, 0, "");
      return cells;
    });
    setManualColWidths((prev) => {
      if (!prev) return null;
      const next = [...prev];
      next.splice(targetIndex, 0, 140);
      return next;
    });
    setWrapStates((prev) => {
      const next = [...prev];
      next.splice(targetIndex, 0, true);
      return next;
    });
    emitChange({ ...data, columns: nextCols, rows: nextRows });
  };

  const handleDeleteColumn = (colIndex: number) => {
    if (readOnly || data.columns.length <= 1) return;
    const nextCols = data.columns.filter((_, i) => i !== colIndex);
    const nextRows = data.rows.map((row) => row.filter((_, i) => i !== colIndex));
    setManualColWidths((prev) => (prev ? prev.filter((_, i) => i !== colIndex) : null));
    setWrapStates((prev) => prev.filter((_, i) => i !== colIndex));
    if (pinnedColIndex === colIndex) setPinnedColIndex(null);
    emitChange({ ...data, columns: nextCols, rows: nextRows });
  };

  const handleAlign = (colIndex: number, alignment: "left" | "center" | "right") => {
    if (readOnly) return;
    const nextCols = data.columns.map((c, i) => (i === colIndex ? { ...c, alignment } : c));
    emitChange({ ...data, columns: nextCols });
  };

  const handleDuplicateColumn = (colIndex: number) => {
    if (readOnly) return;
    const sourceCol = data.columns[colIndex];
    const newCol: TableColumn = {
      ...sourceCol,
      id: `col_${Date.now()}`,
      name: `${sourceCol.name} (Copy)`,
    };
    const nextCols = [...data.columns];
    nextCols.splice(colIndex + 1, 0, newCol);
    const nextRows = data.rows.map((row) => {
      const cells = [...row];
      cells.splice(colIndex + 1, 0, row[colIndex] || "");
      return cells;
    });
    setManualColWidths((prev) => {
      if (!prev) return null;
      const next = [...prev];
      next.splice(colIndex + 1, 0, prev[colIndex] || 140);
      return next;
    });
    setWrapStates((prev) => {
      const next = [...prev];
      next.splice(colIndex + 1, 0, prev[colIndex] ?? true);
      return next;
    });
    emitChange({ ...data, columns: nextCols, rows: nextRows });
  };

  const handleColumnNameChange = (colIndex: number, name: string) => {
    const nextCols = data.columns.map((c, i) => (i === colIndex ? { ...c, name } : c));
    emitChange({ ...data, columns: nextCols });
  };

  const handleAddRow = () => {
    if (readOnly) return;
    const newRow = data.columns.map(() => "");
    setRowHeights((prev) => [...prev, 36]);
    emitChange({ ...data, rows: [...data.rows, newRow] });
  };

  const handleDeleteRow = (rowIndex: number) => {
    if (readOnly) return;
    const nextRows = data.rows.filter((_, i) => i !== rowIndex);
    setRowHeights((prev) => prev.filter((_, i) => i !== rowIndex));
    emitChange({ ...data, rows: nextRows });
  };

  const handleCellChange = (rIdx: number, cIdx: number, val: string) => {
    const nextRows = data.rows.map((r, i) =>
      i === rIdx ? r.map((c, j) => (j === cIdx ? val : c)) : r,
    );
    emitChange({ ...data, rows: nextRows });
  };

  const handleStartColResize = (cIdx: number, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    let baseline = manualColWidths ? [...manualColWidths] : null;
    if (!baseline) {
      const ths = containerRef.current?.querySelectorAll<HTMLTableCellElement>("thead th");
      if (ths && ths.length >= data.columns.length) {
        baseline = data.columns.map((_, idx) => {
          const rectW = Math.round(ths[idx]?.getBoundingClientRect?.().width ?? 0);
          return rectW >= 60 ? rectW : colWidths[idx] || 140;
        });
      } else {
        baseline = data.columns.map((_, idx) => colWidths[idx] || 140);
      }
      setManualColWidths(baseline);
    }
    const startWidth = baseline[cIdx] || 140;

    const onPointerMove = (moveEvt: PointerEvent) => {
      const delta = moveEvt.clientX - startX;
      const newWidth = Math.max(72, Math.min(640, Math.round(startWidth + delta)));
      setManualColWidths((prev) => {
        const next = prev ? [...prev] : [...baseline!];
        next[cIdx] = newWidth;
        return next;
      });
    };
    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  const handleStartRowResize = (rIdx: number, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startHeight = rowHeights[rIdx] || 36;

    const onPointerMove = (moveEvt: PointerEvent) => {
      const delta = moveEvt.clientY - startY;
      const newHeight = Math.max(28, startHeight + delta);
      setRowHeights((prev) => {
        const next = [...prev];
        next[rIdx] = newHeight;
        return next;
      });
    };
    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  const copyAsMarkdown = () => {
    const md = stringifyMarkdownTable(data);
    void navigator.clipboard?.writeText(md);
    toast.success(t("editor.toastMarkdownCopied"));
  };

  const copyAsCsv = () => {
    const csv = tableDataToCsv(data);
    void navigator.clipboard?.writeText(csv);
    toast.success(t("editor.toastCsvCopied"));
  };

  return {
    containerRef,
    data,
    displayRows,
    colWidths,
    autoMinWidths,
    isManualSizing,
    manualTotalWidth,
    resetAutoWidths,
    rowHeights,
    pinnedColIndex,
    wrapStates,
    allWrapped,
    sortState,
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    density,
    setDensity,
    mobileCardView,
    setMobileCardView,
    expandedOpen,
    setExpandedOpen,
    scrollOverflow,
    handleSort,
    toggleHeaderSort,
    clearSort,
    togglePin,
    toggleWrap,
    toggleAllWrap,
    handleAddColumn,
    handleDeleteColumn,
    handleAlign,
    handleDuplicateColumn,
    handleColumnNameChange,
    handleAddRow,
    handleDeleteRow,
    handleCellChange,
    handleStartColResize,
    handleStartRowResize,
    copyAsMarkdown,
    copyAsCsv,
  };
}
