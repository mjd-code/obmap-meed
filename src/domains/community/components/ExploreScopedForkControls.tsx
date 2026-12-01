import type { ForkMode } from "@/domains/auth/shared/api/policyEngine";
import type { CommunityArtifactItem } from "@/domains/community/shared/utils/communityCatalogData";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import { BookOpen, PenTool } from "lucide-react";
import { Link } from "react-router-dom";

const FORK_MODES: readonly ForkMode[] = ["full", "selective", "remix"];

export interface ExploreScopedForkControlsProps {
  artifact: CommunityArtifactItem;
  readerUrl: string;
  forkMode: ForkMode;
  onForkModeChange: (mode: ForkMode) => void;
  selectedSlugs: string[];
  onToggleSlug: (slug: string) => void;
  onCloseDrawer: () => void;
  onSubmitFork: () => void;
}

export function ExploreScopedForkControls({
  artifact,
  readerUrl,
  forkMode,
  onForkModeChange,
  selectedSlugs,
  onToggleSlug,
  onCloseDrawer,
  onSubmitFork,
}: ExploreScopedForkControlsProps) {
  const { t } = useTranslation();
  const previewNotes = artifact.previewNotes ?? [];
  const activeModeLabel = t(`fork.mode.${forkMode}` as const);

  return (
    <div className="space-y-3 pt-1" data-testid="explore-scoped-fork-controls">
      <div className="rounded-xl border border-border bg-card/60 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-foreground">{t("fork.modeLabel")}</span>
            <HelpHint topic="scoped-fork" />
          </div>
          <span className="sidra-text-2xs text-muted-foreground">{activeModeLabel}</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {FORK_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              data-fork-mode={mode}
              onClick={() => onForkModeChange(mode)}
              className={cn(
                "rounded-md border px-2 py-1.5 sidra-text-2xs font-medium transition-colors",
                forkMode === mode
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`fork.mode.${mode}` as const)}
            </button>
          ))}
        </div>

        <p className="sidra-text-2xs text-muted-foreground leading-relaxed">
          {t(`fork.modeDesc.${forkMode}` as const)}
        </p>

        {forkMode === "selective" && previewNotes.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border/60" data-testid="selective-fork-notes-list">
            <p className="sidra-text-2xs font-medium text-foreground">
              {t("fork.selectNotesHeading", { count: selectedSlugs.length })}
            </p>
            <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
              {previewNotes.map((pn) => {
                const slug = pn.slug || pn.title;
                const checked = selectedSlugs.includes(slug);
                return (
                  <label
                    key={slug}
                    className="flex items-center gap-2 rounded-md border border-border/60 bg-background/70 px-2 py-1 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      data-selective-note={slug}
                      onChange={() => onToggleSlug(slug)}
                      className="rounded border-border accent-primary"
                    />
                    <span className="truncate">{pn.title}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <p className="sidra-text-2xs text-muted-foreground">{t("fork.scopeASafeNote")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Link to={readerUrl} onClick={onCloseDrawer} className="block">
          <Button type="button" variant="outline" data-action="open-public-reader" className="w-full gap-2">
            <BookOpen className="h-4 w-4" />
            Baca di Public Reader
          </Button>
        </Link>
        <Button type="button" data-action="fork-with-preset" className="w-full gap-2" onClick={onSubmitFork}>
          <PenTool className="h-4 w-4" />
          {t("fork.submitBtn", { mode: activeModeLabel })}
        </Button>
      </div>
    </div>
  );
}
