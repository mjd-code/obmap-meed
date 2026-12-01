import React from "react";
import {
  Bold,
  Check,
  CheckSquare,
  Code,
  FileText,
  Heading,
  Italic,
  Quote,
  Redo2,
  Slash,
  Table,
  Undo2,
} from "lucide-react";
import type { EditorApi } from "@/domains/editor/shared/utils/editor.types";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface MobileEditAccessoryBarProps {
  visible: boolean;
  api: EditorApi | null;
  onDone: () => void;
}

/**
 * Touch-ergonomic mobile keyboard accessory bar (`< md` in Edit Mode).
 * Docked inside the `--sidra-viewport-h` flex container so it sits cleanly
 * right above the software keyboard without covering active cursor lines.
 */
export const MobileEditAccessoryBar: React.FC<MobileEditAccessoryBarProps> = ({
  visible,
  api,
  onDone,
}) => {
  const { t } = useTranslation();

  if (!visible) return null;

  const preventBlur = (e: React.SyntheticEvent) => e.preventDefault();

  const cycleHeading = () => {
    if (!api) return;
    const pos = api.getCursor();
    const lineText = api.getLine(pos.line);
    if (lineText.startsWith("### ")) api.toggleLinePrefix("### ");
    else if (lineText.startsWith("## ")) {
      api.toggleLinePrefix("## ");
      api.toggleLinePrefix("### ");
    } else if (lineText.startsWith("# ")) {
      api.toggleLinePrefix("# ");
      api.toggleLinePrefix("## ");
    } else {
      api.toggleLinePrefix("# ");
    }
  };

  const actions = [
    { id: "undo", label: t("editor.toolbarUndo"), icon: Undo2, run: () => api?.undo?.() },
    { id: "redo", label: t("editor.toolbarRedo"), icon: Redo2, run: () => api?.redo?.() },
    { id: "slash", label: t("editor.mobileSlashCmd"), icon: Slash, run: () => api?.replaceSelection("/") },
    { id: "heading", label: t("editor.mobileHeadingCycle"), icon: Heading, run: cycleHeading },
    { id: "bold", label: t("editor.toolbarBold"), icon: Bold, run: () => api?.toggleWrap("**") },
    { id: "italic", label: t("editor.toolbarItalic"), icon: Italic, run: () => api?.toggleWrap("*") },
    { id: "task", label: t("editor.toolbarTask"), icon: CheckSquare, run: () => api?.toggleLinePrefix("- [ ] ") },
    { id: "wikilink", label: t("editor.toolbarWikilink"), icon: FileText, run: () => api?.toggleWrap("[[", "]]") },
    { id: "quote", label: t("editor.toolbarQuote"), icon: Quote, run: () => api?.toggleLinePrefix("> ") },
    { id: "code", label: t("editor.toolbarCode"), icon: Code, run: () => api?.toggleWrap("`") },
    {
      id: "table",
      label: t("editor.toolbarTable"),
      icon: Table,
      run: () => api?.insertBlock("| Column | Column |\n| --- | --- |\n|  |  |"),
    },
  ];

  return (
    <div
      role="toolbar"
      aria-label={t("editor.mobileAccessoryAria")}
      data-testid="mobile-edit-accessory-bar"
      className={cn(
        "md:hidden w-full min-w-0 shrink-0 flex items-center gap-1 border-t border-border/70 bg-background/95 backdrop-blur-md px-2 py-1",
        "pb-[max(0.25rem,env(safe-area-inset-bottom))]",
      )}
    >
      <div className="flex-1 min-w-0 flex items-center gap-0.5 overflow-x-auto no-scrollbar">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              disabled={!api}
              onPointerDown={preventBlur}
              onMouseDown={preventBlur}
              onClick={() => action.run()}
              aria-label={action.label}
              className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 active:bg-muted disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onDone}
        data-testid="mobile-edit-done-btn"
        className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-primary text-primary-foreground px-3 h-9 sidra-text-xs font-semibold shadow-xs active:scale-95 transition-transform cursor-pointer"
      >
        <Check className="w-3.5 h-3.5" />
        <span>{t("editor.mobileDoneBtn")}</span>
      </button>
    </div>
  );
};
