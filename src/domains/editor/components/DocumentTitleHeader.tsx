import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronRight, Clock, PenLine, Tag } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { countWords, parseFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import { estimateReadingMinutes } from "@/domains/editor/shared/utils/documentModeUtils";
import { isEmptyValue } from "@/domains/editor/shared/hooks/useEditorPropertiesController";
import { useEditorSettingsStore } from "@/domains/editor/shared/stores/useEditorSettingsStore";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";

interface DocumentTitleHeaderProps {
  name: string;
  content: string;
  nodeType: "folder" | "file" | "media" | "pdf";
  nodeTags?: string[];
  isReading: boolean;
  readOnlyPreview?: boolean;
  onNameChange: (next: string) => void;
  onEnterTitle?: () => void;
  onTagClick?: (tag: string) => void;
  onRequestEditProperties?: () => void;
}

export const DocumentTitleHeader: React.FC<DocumentTitleHeaderProps> = ({
  name,
  content,
  nodeType,
  nodeTags = [],
  isReading,
  readOnlyPreview = false,
  onNameChange,
  onEnterTitle,
  onTagClick,
  onRequestEditProperties,
}) => {
  const { t } = useTranslation();
  const showReadingMeta = useEditorSettingsStore((s) => s.appearance.showReadingMeta);
  const showProperties = useEditorSettingsStore((s) => s.toolbar.showProperties);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [propsOpen, setPropsOpen] = useState(false);

  const words = useMemo(() => (nodeType === "file" ? countWords(content) : 0), [content, nodeType]);
  const readMinutes = useMemo(() => estimateReadingMinutes(words), [words]);

  const parsedFrontmatter = useMemo(
    () => (nodeType === "file" ? parseFrontmatter(content) : { properties: [] }),
    [content, nodeType],
  );

  const nonEmptyProps = useMemo(
    () => parsedFrontmatter.properties.filter((p) => !isEmptyValue(p.value)),
    [parsedFrontmatter.properties],
  );

  const combinedTags = useMemo(() => {
    const out = new Set<string>(nodeTags);
    const fmTags = nonEmptyProps.find((p) => p.key.toLowerCase() === "tags")?.value;
    if (Array.isArray(fmTags)) {
      fmTags.forEach((tag) => {
        const clean = String(tag).trim().replace(/^#/, "");
        if (clean) out.add(clean);
      });
    }
    return Array.from(out).slice(0, 6);
  }, [nodeTags, nonEmptyProps]);

  const epistemicBadge = useMemo(() => {
    const match = nonEmptyProps.find(
      (p) => p.key.toLowerCase() === "epistemic_status" || p.key.toLowerCase() === "status",
    );
    return match ? String(match.value).trim() : null;
  }, [nonEmptyProps]);

  // Auto-size multi-line title textarea in Edit Mode
  useEffect(() => {
    const el = titleRef.current;
    if (!el || isReading) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [name, isReading]);

  const placeholder =
    nodeType === "folder" ? t("editor.untitledFolder") : t("editor.untitledNote");

  return (
    <header className="space-y-2.5 mb-3">
      {isReading || nodeType !== "file" && readOnlyPreview ? (
        <h1
          data-testid="document-reading-title"
          className="w-full break-words text-2xl sm:text-3xl lg:text-[2rem] font-bold tracking-tight leading-tight text-foreground select-text"
          style={{ fontFamily: "var(--sidra-font-heading, var(--sidra-font-ui))" }}
        >
          {name.trim() || placeholder}
        </h1>
      ) : (
        <textarea
          ref={titleRef}
          rows={1}
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onEnterTitle?.();
            }
          }}
          placeholder={placeholder}
          data-testid="document-edit-title"
          className="w-full resize-none overflow-hidden bg-transparent border-0 p-0 text-2xl sm:text-3xl lg:text-[2rem] font-bold tracking-tight leading-tight text-foreground placeholder:text-muted-foreground/35 focus:outline-none focus:ring-0 selection:bg-primary/20"
          style={{ fontFamily: "var(--sidra-font-heading, var(--sidra-font-ui))" }}
        />
      )}

      {isReading && nodeType === "file" && showReadingMeta && (
        <div
          data-testid="reading-meta-strip"
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sidra-text-xs text-muted-foreground"
        >
          {words > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 opacity-75" />
              <span>{t("editor.minRead", { min: readMinutes })}</span>
              <span aria-hidden="true">·</span>
              <span>
                {words} {words === 1 ? t("editor.wordSingular") : t("editor.wordPlural")}
              </span>
            </span>
          )}

          {epistemicBadge && (
            <Badge variant="outline" className="sidra-text-2xs font-mono capitalize gap-1">
              <BookOpen className="w-3 h-3 text-primary" />
              {epistemicBadge}
            </Badge>
          )}

          {combinedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {combinedTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick?.(tag)}
                  className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 px-2 py-0.5 sidra-text-2xs font-medium transition-colors cursor-pointer"
                >
                  <Tag className="w-2.5 h-2.5 opacity-75" />
                  <span>{tag}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {isReading && nodeType === "file" && showProperties && nonEmptyProps.length > 0 && (
        <div
          data-testid="reading-properties-summary"
          className="rounded-lg border border-border/50 bg-muted/20 px-2.5 py-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPropsOpen((v) => !v)}
              aria-expanded={propsOpen}
              className="flex items-center gap-1.5 min-w-0 flex-1 text-left sidra-text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <ChevronRight
                className={cn(
                  "w-3.5 h-3.5 shrink-0 transition-transform duration-150",
                  propsOpen && "rotate-90",
                )}
              />
              <span>{t("editor.propertiesTitle")}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-muted/70 sidra-text-2xs font-normal">
                {nonEmptyProps.length}
              </span>
              {!propsOpen && (
                <div className="hidden sm:flex items-center gap-1 min-w-0 overflow-hidden ml-1">
                  {nonEmptyProps.slice(0, 3).map((p) => (
                    <span
                      key={p.key}
                      className="inline-flex items-center gap-1 rounded border border-border/50 bg-background/60 px-1.5 py-0.5 sidra-text-2xs font-mono text-foreground/80 truncate max-w-[160px]"
                    >
                      <span className="text-muted-foreground">{p.key}:</span>
                      <span className="truncate">
                        {Array.isArray(p.value) ? p.value.join(", ") : String(p.value)}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </button>

            {!readOnlyPreview && onRequestEditProperties && (
              <button
                type="button"
                onClick={onRequestEditProperties}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 sidra-text-2xs text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer shrink-0"
              >
                <PenLine className="w-3 h-3" />
                <span>{t("editor.editProperties")}</span>
              </button>
            )}
          </div>

          {propsOpen && (
            <dl className="mt-2 pt-2 border-t border-border/40 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 sidra-text-xs">
              {nonEmptyProps.map((prop) => (
                <div key={prop.key} className="flex items-baseline gap-2 min-w-0">
                  <dt className="text-muted-foreground font-mono sidra-text-2xs shrink-0 min-w-[90px]">
                    {prop.key}
                  </dt>
                  <dd className="text-foreground break-words min-w-0">
                    {Array.isArray(prop.value) ? prop.value.join(", ") : String(prop.value)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}

      <div className="h-px bg-border/45" />
    </header>
  );
};
