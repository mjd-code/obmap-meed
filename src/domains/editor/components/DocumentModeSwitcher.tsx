import React from "react";
import { BookOpen, Check, ChevronDown, Code2, Columns2, PenLine } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/global/ui/dropdown-menu";
import type { EditorMode } from "@/domains/editor/shared/utils/editor.types";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface DocumentModeSwitcherProps {
  activeMode: EditorMode;
  splitPreviewOpen: boolean;
  onSelectMode: (mode: EditorMode) => void;
  onToggleSplitPreview: () => void;
}

/**
 * Unified Read / Edit segmented pill with power dropdown for Live Preview,
 * Source Markdown, and desktop Split Live Preview.
 */
export const DocumentModeSwitcher: React.FC<DocumentModeSwitcherProps> = ({
  activeMode,
  splitPreviewOpen,
  onSelectMode,
  onToggleSplitPreview,
}) => {
  const { t } = useTranslation();
  const isReading = activeMode === "reading";

  return (
    <div
      role="group"
      aria-label={t("editor.modeMenuAria")}
      className="inline-flex items-center rounded-lg border border-border/70 bg-muted/40 p-0.5"
    >
      <button
        type="button"
        data-testid="document-mode-read"
        aria-pressed={isReading}
        onClick={() => onSelectMode("reading")}
        title={t("editor.switchToRead")}
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-2 sm:px-2.5 h-7 sm:h-6 sidra-text-xs font-medium transition-colors cursor-pointer",
          isReading
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <BookOpen className={cn("w-3.5 h-3.5", isReading && "text-primary")} />
        <span className="hidden sm:inline">{t("editor.modeRead")}</span>
      </button>

      <button
        type="button"
        data-testid="document-mode-edit"
        aria-pressed={!isReading}
        onClick={() => onSelectMode(activeMode === "source" ? "source" : "live")}
        title={t("editor.switchToEdit")}
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-2 sm:px-2.5 h-7 sm:h-6 sidra-text-xs font-medium transition-colors cursor-pointer",
          !isReading
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <PenLine className={cn("w-3.5 h-3.5", !isReading && "text-primary")} />
        <span className="hidden sm:inline">{t("editor.modeEdit")}</span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-testid="document-mode-menu"
            aria-label={t("editor.modeMenuAria")}
            className="inline-flex items-center justify-center w-6 h-7 sm:h-6 rounded-md text-muted-foreground hover:text-foreground hover:bg-background/60 transition-colors cursor-pointer"
          >
            <ChevronDown className="w-3 h-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 sidra-text-xs">
          <DropdownMenuItem onClick={() => onSelectMode("reading")} className="gap-2 cursor-pointer">
            <BookOpen className="w-3.5 h-3.5" />
            <span className="flex-1">{t("editor.modeRead")}</span>
            {activeMode === "reading" && <Check className="w-3.5 h-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSelectMode("live")} className="gap-2 cursor-pointer">
            <PenLine className="w-3.5 h-3.5" />
            <span className="flex-1">{t("editor.modeLivePreview")}</span>
            {activeMode === "live" && <Check className="w-3.5 h-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuItem
            data-testid="document-mode-source"
            onClick={() => onSelectMode("source")}
            className="gap-2 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span className="flex-1">{t("editor.modeSource")}</span>
            {activeMode === "source" && <Check className="w-3.5 h-3.5 text-primary" />}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            data-testid="document-mode-split"
            onClick={onToggleSplitPreview}
            className="hidden lg:flex gap-2 cursor-pointer"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span className="flex-1">{t("editor.modeSplitPreview")}</span>
            {splitPreviewOpen && <Check className="w-3.5 h-3.5 text-primary" />}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
