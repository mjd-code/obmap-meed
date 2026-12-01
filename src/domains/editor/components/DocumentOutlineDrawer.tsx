import React from "react";
import { Hash, ListTree } from "lucide-react";
import { Button } from "@/global/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/global/ui/popover";
import { Badge } from "@/global/ui/badge";
import { ScrollArea } from "@/global/ui/scroll-area";
import type { HeadingNode } from "@/domains/editor/shared/utils/headingTree";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface DocumentOutlineDrawerProps {
  headings: readonly HeadingNode[];
  activeHeadingId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectHeading: (heading: HeadingNode) => void;
}

/**
 * Responsive 1-tap Document Outline popover/drawer inside the workbench header,
 * live-parsed from active editor content with scrollspy highlighting.
 */
export const DocumentOutlineDrawer: React.FC<DocumentOutlineDrawerProps> = ({
  headings,
  activeHeadingId,
  open,
  onOpenChange,
  onSelectHeading,
}) => {
  const { t } = useTranslation();

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={open ? "secondary" : "ghost"}
          size="icon"
          data-testid="document-outline-trigger"
          className="h-9 w-9 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground"
          aria-label={t("editor.outlineTitle")}
          title={t("editor.outlineTitle")}
        >
          <ListTree className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        data-testid="document-outline-popover"
        className="w-[min(280px,calc(100vw-24px))] p-2.5 bg-popover border-border shadow-xl z-50"
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-1 border-b border-border/50">
          <span className="sidra-text-xs font-semibold text-foreground flex items-center gap-1.5">
            <ListTree className="w-3.5 h-3.5 text-primary" />
            <span>{t("editor.outlineTitle")}</span>
          </span>
          {headings.length > 0 && (
            <Badge variant="outline" className="sidra-text-2xs">
              {headings.length}
            </Badge>
          )}
        </div>

        {headings.length === 0 ? (
          <p className="py-3 px-1 sidra-text-xs text-muted-foreground">
            {t("editor.outlineEmpty")}
          </p>
        ) : (
          <ScrollArea className="max-h-72 pr-1">
            <nav aria-label={t("editor.outlineTitle")} className="space-y-0.5">
              {headings.map((h) => {
                const isActive = h.id === activeHeadingId;
                return (
                  <button
                    key={h.id}
                    type="button"
                    data-outline-heading-id={h.id}
                    onClick={() => {
                      onSelectHeading(h);
                      onOpenChange(false);
                    }}
                    style={{ paddingLeft: `${Math.max(8, (h.level - 1) * 12 + 8)}px` }}
                    className={cn(
                      "w-full flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left sidra-text-xs transition-colors cursor-pointer",
                      isActive
                        ? "bg-primary/12 text-primary font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                    )}
                  >
                    <Hash className="w-3 h-3 shrink-0 opacity-70" />
                    <span className="truncate">{h.label}</span>
                  </button>
                );
              })}
            </nav>
          </ScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
};
