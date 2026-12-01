/**
 * Mode-Aware Editor Contract Bar (`Wave 2C · v0.2.3`, Compact Chrome `Wave 3A · v0.3.2`).
 * Adapts to `freeform` | `atlas` | `studio` and collapses to 1-line summary in `Interface Profile: Minimal`.
 */

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Eye,
  ListTree,
  Maximize2,
  Network,
  PenTool,
} from "lucide-react";
import { useInterfaceProfile, useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import { parseFrontmatter, writeFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { openCanvasView } from "@/domains/workspace/shared/api/graphCanvasCommands";
import { inspectNoteForWorkspaceMode } from "@/domains/workspace/shared/utils/workspaceModeContracts";
import { AtlasSourceTierSelector } from "@/domains/editor/components/AtlasSourceTierSelector";

export interface EditorModeContractBarProps {
  value: string;
  onChange: (next: string) => void;
  backlinksCount?: number;
  livePreviewOpen?: boolean;
  onToggleLivePreview?: () => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
}

const CLAIM_TYPES = ["thesis", "claim", "evidence", "counterargument", "question"] as const;

export function EditorModeContractBar({
  value,
  onChange,
  backlinksCount = 0,
  livePreviewOpen = false,
  onToggleLivePreview,
  focusMode = false,
  onToggleFocusMode,
}: EditorModeContractBarProps) {
  const primaryMode = useSidraConfigStore((s) => s.config.mode.primary_mode);
  const { interfaceProfile } = useInterfaceProfile();
  const { t } = useTranslation();
  const [isCompact, setIsCompact] = useState<boolean>(() => interfaceProfile === "minimal");

  useEffect(() => {
    if (interfaceProfile === "minimal") setIsCompact(true);
    else if (interfaceProfile === "pro") setIsCompact(false);
  }, [interfaceProfile]);

  const inspection = useMemo(
    () => inspectNoteForWorkspaceMode({ mode: primaryMode, content: value, backlinksCount }),
    [backlinksCount, primaryMode, value],
  );

  const setYamlKey = (key: string, nextValue: string) => {
    const parsed = parseFrontmatter(value);
    if (!nextValue) {
      const filtered = parsed.properties.filter(
        (p) => p.key.toLowerCase() !== key.toLowerCase(),
      );
      onChange(writeFrontmatter(value, filtered));
      return;
    }
    const exists = parsed.properties.some((p) => p.key.toLowerCase() === key.toLowerCase());
    const nextProps = exists
      ? parsed.properties.map((p) => (p.key.toLowerCase() === key.toLowerCase() ? { ...p, value: nextValue } : p))
      : [...parsed.properties, { key, type: "select" as const, value: nextValue }];
    onChange(writeFrontmatter(value, nextProps));
  };

  if (inspection.mode === "freeform" || inspection.mode === "study") {
    return null;
  }

  const CollapseButton = (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      data-testid="mode-contract-collapse-toggle"
      aria-expanded={!isCompact}
      aria-label={isCompact ? t("editor.compactBarExpand") : t("editor.compactBarCollapse")}
      className="h-6 w-6 shrink-0"
      onClick={() => setIsCompact((v) => !v)}
    >
      {isCompact ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
    </Button>
  );

  if (inspection.mode === "atlas") {
    return (
      <div
        data-testid="editor-mode-contract-bar"
        data-active-mode-contract="atlas"
        data-compact-mode={isCompact ? "true" : "false"}
        className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-1.5 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {CollapseButton}
            <Compass className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="sidra-text-xs font-semibold text-foreground">{t("editor.atlasInspectorTitle")}</span>
            <Badge variant="outline" className="sidra-text-2xs font-mono">epistemic: {inspection.epistemicStatus}</Badge>
            <Badge variant="secondary" className="sidra-text-2xs font-mono">sources: {inspection.sourcesCount}</Badge>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="atlas-open-canvas-btn"
            className="h-6 px-2 sidra-text-2xs gap-1"
            onClick={() => openCanvasView("mindmap")}
          >
            <Network className="h-3 w-3 text-primary" /> {t("editor.argumentCanvas")}
          </Button>
        </div>

        {!isCompact && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="sidra-text-2xs text-muted-foreground mr-1">Claim Role:</span>
                {CLAIM_TYPES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    data-atlas-claim-role={role}
                    onClick={() => setYamlKey("claim_type", role)}
                    className={cn(
                      "rounded-md border px-2 py-0.5 sidra-text-2xs font-medium capitalize transition-colors",
                      inspection.claimType.toLowerCase() === role
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {role}
                  </button>
                ))}
              </div>
              {inspection.isOrphan && (
                <span data-testid="atlas-orphan-hint" className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning/10 px-2 py-0.5 sidra-text-2xs text-warning">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  {t("editor.orphanHint")}
                </span>
              )}
            </div>
            {interfaceProfile !== "minimal" && (
              <AtlasSourceTierSelector
                sourceTier={inspection.sourceTier}
                onSelectSourceTier={(tier) => setYamlKey("source_tier", tier)}
              />
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="editor-mode-contract-bar"
      data-active-mode-contract="studio"
      data-compact-mode={isCompact ? "true" : "false"}
      className="rounded-xl border border-border/80 bg-card/75 px-3 py-1.5 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {CollapseButton}
          <PenTool className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="sidra-text-xs font-semibold text-foreground">{t("editor.studioWorkbenchTitle")}</span>
          <Badge
            variant={inspection.studioReadyCount === inspection.studioChecklist.length ? "success" : "secondary"}
            data-testid="studio-checklist-score"
            className="sidra-text-2xs font-mono"
          >
            Pre-Publish: {inspection.studioReadyCount}/{inspection.studioChecklist.length}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          {onToggleFocusMode && (
            <Button
              type="button"
              size="sm"
              variant={focusMode ? "default" : "outline"}
              data-testid="studio-focus-toggle"
              className="h-6 px-2 sidra-text-2xs gap-1"
              onClick={onToggleFocusMode}
            >
              <Maximize2 className="h-3 w-3" /> {focusMode ? t("editor.focusActive") : t("editor.focusMode")}
            </Button>
          )}
          {onToggleLivePreview && (
            <Button
              type="button"
              size="sm"
              variant={livePreviewOpen ? "default" : "outline"}
              data-testid="studio-live-preview-toggle"
              className="h-6 px-2 sidra-text-2xs gap-1"
              onClick={onToggleLivePreview}
            >
              <Eye className="h-3 w-3" /> {livePreviewOpen ? t("editor.livePreviewClose") : t("editor.livePreviewOpen")}
            </Button>
          )}
        </div>
      </div>

      {!isCompact && (
        <>
          <div data-testid="studio-chapters-strip" className="flex flex-wrap items-center gap-1.5 sidra-text-2xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <ListTree className="h-3 w-3 text-primary" /> Chapters ({inspection.chapters.length}):
            </span>
            {inspection.chapters.length === 0 ? (
              <span>{t("reader.tocEmpty")}</span>
            ) : (
              inspection.chapters.slice(0, 6).map((ch) => (
                <button
                  key={`${ch.line}-${ch.text}`}
                  type="button"
                  data-studio-chapter-line={ch.line}
                  onClick={() => window.dispatchEvent(new CustomEvent("sidra-jump-heading", { detail: { line: ch.line } }))}
                  className="rounded border border-border/70 bg-background px-1.5 py-0.5 hover:border-primary/50 hover:text-foreground truncate max-w-[180px]"
                >
                  H{ch.level} · {ch.text}
                </button>
              ))
            )}
          </div>

          <div data-testid="studio-prepublish-checklist" className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-0.5">
            {inspection.studioChecklist.map((item) => (
              <div
                key={item.id}
                data-checklist-item={item.id}
                data-checklist-passed={String(item.passed)}
                className={cn(
                  "rounded-lg border px-2 py-1 flex items-center gap-1.5 sidra-text-2xs",
                  item.passed ? "border-success/35 bg-success/10 text-foreground" : "border-border/70 bg-background/60 text-muted-foreground",
                )}
              >
                {item.passed ? <CheckCircle2 className="h-3 w-3 text-success shrink-0" /> : <BookOpen className="h-3 w-3 text-muted-foreground shrink-0" />}
                <div className="min-w-0">
                  <p className="font-medium truncate">{item.label}</p>
                  <p className="sidra-text-2xs opacity-80 truncate">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
