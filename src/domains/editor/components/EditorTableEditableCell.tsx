import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/global/utils";
import { EditorTableCellContent } from "@/domains/editor/components/EditorTableCellContent";

interface EditorTableEditableCellProps {
  rowIndex: number;
  colIndex: number;
  value: string;
  isWrapped: boolean;
  definitionsMap?: Map<string, string>;
  onSaveFootnote?: (label: string, newText: string) => void;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
  onCommit: (nextValue: string) => void;
  onNavigateCell: (rowDelta: number, colDelta: number) => void;
}

/**
 * Renders identical rich Markdown in Edit Mode when unfocused and seamlessly switches
 * to an inline editor on click or keyboard activation, with safe flush-on-unmount.
 */
export const EditorTableEditableCell: React.FC<EditorTableEditableCellProps> = ({
  rowIndex,
  colIndex,
  value,
  isWrapped,
  definitionsMap,
  onSaveFootnote,
  onWikilinkClick,
  onTagClick,
  onCommit,
  onNavigateCell,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const editingRef = useRef(editing);
  const draftRef = useRef(draft);
  const valueRef = useRef(value);
  const onCommitRef = useRef(onCommit);
  editingRef.current = editing;
  draftRef.current = draft;
  valueRef.current = value;
  onCommitRef.current = onCommit;

  useEffect(() => {
    if (!editing) {
      setDraft(value);
    }
  }, [value, editing]);

  useEffect(() => {
    return () => {
      if (editingRef.current && draftRef.current !== valueRef.current) {
        onCommitRef.current(draftRef.current);
      }
    };
  }, []);

  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!editing) return;
    const el = isWrapped ? textareaRef.current : inputRef.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange?.(len, len);
    if (isWrapped && textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [editing, isWrapped]);

  const commitAndClose = () => {
    if (!editingRef.current) return;
    editingRef.current = false;
    setEditing(false);
    const normalized = draftRef.current.replace(/\r?\n/g, " ");
    if (normalized !== valueRef.current) {
      onCommitRef.current(normalized);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      editingRef.current = false;
      setDraft(valueRef.current);
      setEditing(false);
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      commitAndClose();
      onNavigateCell(0, e.shiftKey ? -1 : 1);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      commitAndClose();
      onNavigateCell(1, 0);
    }
  };

  if (!editing) {
    return (
      <div
        role="button"
        tabIndex={0}
        data-table-cell={`${rowIndex}-${colIndex}`}
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (target?.closest("a, button, .wikilink, .hashtag, [data-footnote-label]")) {
            return;
          }
          setDraft(value);
          setEditing(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " " || e.key === "F2") {
            e.preventDefault();
            setDraft(value);
            setEditing(true);
          }
        }}
        className={cn(
          "min-h-[1.375rem] cursor-text text-foreground/95 leading-relaxed rounded px-1 -mx-1 hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50 select-text",
          isWrapped ? "whitespace-normal [overflow-wrap:break-word]" : "whitespace-nowrap truncate",
        )}
      >
        {value ? (
          <EditorTableCellContent
            text={value}
            definitionsMap={definitionsMap}
            onSaveFootnote={onSaveFootnote}
            onWikilinkClick={onWikilinkClick}
            onTagClick={onTagClick}
          />
        ) : (
          <span className="opacity-0 select-none">_</span>
        )}
      </div>
    );
  }

  if (isWrapped) {
    return (
      <textarea
        ref={textareaRef}
        rows={1}
        value={draft}
        data-testid={`table-cell-input-${rowIndex}-${colIndex}`}
        onChange={(e) => {
          setDraft(e.target.value);
          e.target.style.height = "auto";
          e.target.style.height = `${e.target.scrollHeight}px`;
        }}
        onBlur={commitAndClose}
        onKeyDown={handleKeyDown}
        className="w-full min-h-[1.5rem] bg-background/85 ring-1 ring-primary/60 text-foreground focus:outline-none rounded px-1.5 py-0.5 sidra-text-xs whitespace-pre-wrap [overflow-wrap:break-word] resize-none leading-relaxed"
      />
    );
  }

  return (
    <input
      ref={inputRef}
      type="text"
      value={draft}
      data-testid={`table-cell-input-${rowIndex}-${colIndex}`}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commitAndClose}
      onKeyDown={handleKeyDown}
      className="w-full min-h-[1.5rem] bg-background/85 ring-1 ring-primary/60 text-foreground focus:outline-none rounded px-1.5 py-0.5 sidra-text-xs whitespace-nowrap"
    />
  );
};
