import { ExternalLink, FileText, Globe2, Quote } from "lucide-react";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import type { EditorHoverPreviewData } from "@/domains/editor/shared/utils/hoverPreviewResolver";

export interface EditorHoverPreviewCardProps {
  preview: EditorHoverPreviewData;
  rect: { left: number; top: number; bottom: number; width: number };
  onOpenWikilink?: (target: string) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export function EditorHoverPreviewCard({
  preview,
  rect,
  onOpenWikilink,
  onMouseEnter,
  onMouseLeave,
}: EditorHoverPreviewCardProps) {
  const { t } = useTranslation();
  const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 768;
  const cardWidth = Math.min(300, Math.max(220, viewportWidth - 24));
  const clampedLeft = Math.max(12, Math.min(rect.left, viewportWidth - cardWidth - 12));
  const preferBelow = rect.bottom + 185 < viewportHeight;
  const top = preferBelow
    ? Math.min(viewportHeight - 170, rect.bottom + 6)
    : Math.max(12, rect.top - 165);

  return (
    <div
      role="tooltip"
      data-testid="editor-hover-preview-card"
      data-preview-kind={preview.kind}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ position: "fixed", left: clampedLeft, top, width: cardWidth, zIndex: 60 }}
      className="rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg space-y-2 animate-in fade-in-0 zoom-in-95 duration-100"
    >
      {preview.kind === "footnote" ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <Badge variant="outline" className="sidra-text-2xs font-mono gap-1">
              <Quote className="h-3 w-3 text-primary" />
              {t("editor.hoverFootnoteBadge")} [^{preview.label}]
            </Badge>
          </div>
          <p className="sidra-text-xs text-foreground leading-relaxed break-words">
            {preview.found ? preview.text : t("editor.hoverFootnoteEmpty")}
          </p>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <Badge variant={preview.isCrossVault ? "info" : "secondary"} className="sidra-text-2xs gap-1">
              {preview.isCrossVault ? <Globe2 className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
              {preview.isCrossVault ? t("editor.hoverCrossVaultBadge") : t("editor.hoverLocalNoteBadge")}
            </Badge>
            {preview.found && !preview.isCrossVault && onOpenWikilink && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="hover-preview-open-btn"
                onClick={() => onOpenWikilink(preview.target)}
                className="h-6 px-2 sidra-text-2xs gap-1 text-primary"
              >
                <ExternalLink className="h-3 w-3" />
                {t("editor.hoverOpenNote")}
              </Button>
            )}
          </div>
          <p className="text-xs font-semibold text-foreground truncate">{preview.title}</p>
          <p className="sidra-text-2xs text-muted-foreground leading-relaxed line-clamp-4 break-words">
            {preview.found ? preview.excerpt || preview.target : t("editor.hoverNotFound")}
          </p>
          {preview.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {preview.tags.map((tag) => (
                <span key={tag} className="rounded bg-muted px-1.5 py-0.5 sidra-text-2xs font-mono text-muted-foreground">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
