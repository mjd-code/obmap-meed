import React, { useEffect, useState } from "react";
import type { EditorView } from "@codemirror/view";
import {
  Bold,
  Bookmark,
  Code,
  FileText,
  Highlighter,
  Italic,
  Link2,
  Strikethrough,
} from "lucide-react";
import type { EditorApi } from "@/domains/editor/shared/utils/editor.types";
import { parseFootnotes } from "@/domains/editor/shared/utils/footnoteParser";
import { useTranslation } from "@/global/i18n";

interface EditorFloatingSelectionToolbarProps {
  view: EditorView | null;
  api: EditorApi | null;
  enabled: boolean;
}

interface FloatingCoords {
  left: number;
  top: number;
}

/**
 * Floating formatting bubble shown above non-empty CodeMirror selections on
 * desktop/tablet pointers, wired directly to Scope A `floating_formatting_toolbar`.
 */
export const EditorFloatingSelectionToolbar: React.FC<
  EditorFloatingSelectionToolbarProps
> = ({ view, api, enabled }) => {
  const { t } = useTranslation();
  const [coords, setCoords] = useState<FloatingCoords | null>(null);

  useEffect(() => {
    if (!enabled || !view) {
      setCoords(null);
      return;
    }

    const syncFromView = () => {
      const sel = view.state.selection.main;
      if (sel.empty || !view.hasFocus) {
        setCoords(null);
        return;
      }
      const start = view.coordsAtPos(sel.from);
      const end = view.coordsAtPos(sel.to);
      if (!start || !end) {
        setCoords(null);
        return;
      }
      const centerX = (start.left + end.right) / 2;
      const barWidth = 276;
      const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
      const left = Math.max(12, Math.min(centerX - barWidth / 2, vw - barWidth - 12));
      const preferAbove = start.top > 96;
      const top = preferAbove ? start.top - 44 : end.bottom + 8;
      setCoords({ left, top });
    };

    const handleSelectionPoll = () => requestAnimationFrame(syncFromView);
    const dom = view.dom;
    dom.addEventListener("mouseup", handleSelectionPoll);
    dom.addEventListener("keyup", handleSelectionPoll);
    dom.addEventListener("focusout", () => setCoords(null));

    return () => {
      dom.removeEventListener("mouseup", handleSelectionPoll);
      dom.removeEventListener("keyup", handleSelectionPoll);
    };
  }, [enabled, view]);

  if (!enabled || !coords || !api) return null;

  const actions = [
    { id: "bold", label: t("editor.toolbarBold"), icon: Bold, run: () => api.toggleWrap("**") },
    { id: "italic", label: t("editor.toolbarItalic"), icon: Italic, run: () => api.toggleWrap("*") },
    { id: "strike", label: t("editor.toolbarStrike"), icon: Strikethrough, run: () => api.toggleWrap("~~") },
    { id: "highlight", label: t("editor.toolbarHighlight"), icon: Highlighter, run: () => api.toggleWrap("==") },
    { id: "code", label: t("editor.toolbarCode"), icon: Code, run: () => api.toggleWrap("`") },
    { id: "wikilink", label: t("editor.toolbarWikilink"), icon: FileText, run: () => api.toggleWrap("[[", "]]") },
    { id: "link", label: t("editor.toolbarLink"), icon: Link2, run: () => api.toggleWrap("[", "](url)") },
    {
      id: "footnote",
      label: "Footnote",
      icon: Bookmark,
      run: () => {
        const parsed = parseFootnotes(api.getValue());
        const sel = api.getSelection();
        api.replaceSelection(`${sel}[^${parsed.nextNumber}]`);
      },
    },
  ];

  return (
    <div
      role="toolbar"
      aria-label={t("editor.toolbarAria")}
      data-testid="floating-selection-toolbar"
      style={{ position: "fixed", left: coords.left, top: coords.top, zIndex: 50 }}
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.preventDefault()}
      className="hidden md:inline-flex items-center gap-0.5 rounded-full border border-border/80 bg-popover/95 backdrop-blur-md px-1.5 py-1 shadow-xl animate-in fade-in-0 zoom-in-95 duration-100"
    >
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <button
            key={action.id}
            type="button"
            onClick={() => action.run()}
            title={action.label}
            aria-label={action.label}
            className="h-7 w-7 inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors cursor-pointer"
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}
    </div>
  );
};
