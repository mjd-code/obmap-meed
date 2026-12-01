// Component for interactive footnote preview and editing.
import React, { useState, useEffect, useRef } from "react";
import { CornerDownLeft, ExternalLink, PenLine, Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger, PopoverAnchor } from "@/global/ui/popover";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

export interface FootnotePopoverProps {
  label: string;
  initialText?: string;
  definitionText?: string;
  readOnly?: boolean;
  onSave?: (newText: string) => void;
  onJumpToSection?: () => void;
  onJumpToBottomSection?: (label: string) => void;
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerAsChild?: boolean;
  virtualElement?: { getBoundingClientRect: () => DOMRect } | null;
}

export const FootnotePopover: React.FC<FootnotePopoverProps> = ({
  label,
  initialText,
  definitionText,
  readOnly = false,
  onSave,
  onJumpToSection,
  onJumpToBottomSection,
  children,
  open,
  onOpenChange,
  triggerAsChild = true,
  virtualElement,
}) => {
  const { t } = useTranslation();
  const effectiveText = initialText ?? definitionText ?? "";
  const [text, setText] = useState(effectiveText);
  const [isEditingInline, setIsEditingInline] = useState(!readOnly);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? open : internalOpen;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setIsEditingInline(!readOnly);
    }
    if (!isControlled) {
      setInternalOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  };

  useEffect(() => {
    setText(effectiveText);
  }, [effectiveText]);

  useEffect(() => {
    setIsEditingInline(!readOnly);
  }, [readOnly]);

  const handleBlur = () => {
    if (text !== effectiveText && onSave) {
      onSave(text);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onSave?.(text);
      if (readOnly) {
        setIsEditingInline(false);
      } else {
        handleOpenChange(false);
      }
    }
  };

  const handleJump = () => {
    if (onJumpToSection) {
      onJumpToSection();
    } else if (onJumpToBottomSection) {
      onJumpToBottomSection(label);
    }
    handleOpenChange(false);
  };

  const trimmed = text.trim();
  const isUrl = /^https?:\/\/\S+$/i.test(trimmed);

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      {virtualElement && (
        <PopoverAnchor virtualRef={{ current: virtualElement }} />
      )}

      {children && (
        <PopoverTrigger asChild={triggerAsChild}>{children}</PopoverTrigger>
      )}

      <PopoverContent
        side="top"
        align="center"
        sideOffset={6}
        alignOffset={0}
        avoidCollisions={true}
        collisionPadding={12}
        sticky="always"
        className={cn(
          "w-[min(280px,calc(100vw-24px))] max-w-[calc(100vw-24px)] box-border",
          "p-2.5 bg-popover/95 backdrop-blur-md border border-border/70 shadow-xl rounded-xl sidra-text-xs space-y-2 z-50",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-1.5 border-b border-border/35">
          <span className="px-1.5 py-0.5 rounded sidra-text-2xs font-mono font-semibold bg-primary/10 text-primary border border-primary/20 leading-none">
            [^{label}]
          </span>
          <div className="flex items-center gap-0.5">
            {isUrl && (
              <a
                href={trimmed}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 sm:p-1 rounded text-muted-foreground hover:text-primary hover:bg-muted/50 transition-colors"
                title={t("editor.footnoteOpenUrl")}
                aria-label={t("editor.footnoteOpenUrl")}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={handleJump}
              className="p-1.5 sm:p-1 rounded text-muted-foreground hover:text-primary hover:bg-muted/50 transition-colors"
              title={t("editor.footnoteJumpToSection")}
              aria-label={t("editor.footnoteJumpToSection")}
            >
              <CornerDownLeft className="w-3.5 h-3.5" />
            </button>
            {readOnly && onSave && (
              <button
                type="button"
                data-testid="footnote-toggle-edit-btn"
                onClick={() => {
                  if (isEditingInline) {
                    onSave(text);
                    setIsEditingInline(false);
                  } else {
                    setIsEditingInline(true);
                  }
                }}
                className="inline-flex items-center gap-1 px-1.5 py-1 rounded sidra-text-2xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                title={isEditingInline ? t("editor.footnoteDone") : t("editor.footnoteEdit")}
                aria-label={isEditingInline ? t("editor.footnoteDone") : t("editor.footnoteEdit")}
              >
                {isEditingInline ? (
                  <Check className="w-3 h-3 text-primary" />
                ) : (
                  <PenLine className="w-3 h-3" />
                )}
                <span>{isEditingInline ? t("editor.footnoteDone") : t("editor.footnoteEdit")}</span>
              </button>
            )}
          </div>
        </div>

        {isEditingInline ? (
          <>
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              placeholder={t("editor.footnotePlaceholder")}
              rows={2}
              autoFocus
              className={cn(
                "w-full min-h-[52px] max-h-[96px] px-2 py-1.5 sidra-text-xs rounded-md",
                "bg-muted/30 focus:bg-background border border-border/50 focus:border-primary/60 outline-none resize-none leading-relaxed text-foreground transition-all placeholder:text-muted-foreground/50",
                "scrollbar-thin scrollbar-thumb-muted-foreground/20",
              )}
            />
            <div className="flex items-center justify-between sidra-text-2xs text-muted-foreground/70 px-0.5">
              <span>{t("editor.footnoteHintSave")}</span>
              <span>{t("editor.footnoteHintBlur")}</span>
            </div>
          </>
        ) : (
          <div
            data-testid="footnote-readonly-body"
            className="sidra-text-xs text-foreground/95 leading-relaxed break-words select-text max-h-40 overflow-y-auto"
          >
            {trimmed ? (
              isUrl ? (
                <a
                  href={trimmed}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline underline-offset-2 break-all"
                >
                  {trimmed}
                </a>
              ) : (
                trimmed
              )
            ) : (
              <span className="italic text-muted-foreground">{t("editor.footnoteNoContent")}</span>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};