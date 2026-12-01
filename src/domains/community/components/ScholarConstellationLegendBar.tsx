import {
  VITALITY_PALETTE,
  type SkillConstellationResult,
  type VitalityBand,
} from "@/domains/community/shared/utils/skillConstellationEngine";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { cn } from "@/global/utils";

const VITALITY_BANDS: readonly VitalityBand[] = ["vibrant", "warm", "dormant", "cold"];

interface ScholarConstellationLegendBarProps {
  summary: SkillConstellationResult["summary"];
  activeFilter: "all" | VitalityBand;
  onFilterChange: (next: "all" | VitalityBand) => void;
}

/**
 * Interactive Mastery Tier & Vitality ($H_{\text{eff}}$) legend + band filter bar
 * paired with `PublicInteractiveGraph` inside the Scholar Constellation tab.
 */
export function ScholarConstellationLegendBar({
  summary,
  activeFilter,
  onFilterChange,
}: ScholarConstellationLegendBarProps) {
  const { t } = useTranslation();

  return (
    <div
      data-testid="skill-constellation-legend"
      className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="sidra-text-xs font-semibold text-foreground">
            {t("constellation.title")}
          </span>
          <HelpHint topic="skill-constellation" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sidra-text-2xs">
          <span className="text-muted-foreground font-medium">
            {t("constellation.masteryHeading")}:
          </span>
          <Badge variant="success" className="sidra-text-2xs">
            Applied ({summary.byMastery.applied})
          </Badge>
          <Badge variant="info" className="sidra-text-2xs">
            Synthesized ({summary.byMastery.synthesized})
          </Badge>
          <Badge variant="secondary" className="sidra-text-2xs">
            Explored ({summary.byMastery.explored})
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="sidra-text-2xs text-muted-foreground font-medium mr-1">
          {t("constellation.vitalityHeading")}:
        </span>
        <button
          type="button"
          data-vitality-filter="all"
          onClick={() => onFilterChange("all")}
          className={cn(
            "px-2.5 py-0.5 rounded-full sidra-text-2xs font-medium border transition-colors",
            activeFilter === "all"
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-background text-muted-foreground border-border hover:text-foreground",
          )}
        >
          {t("constellation.filterAll")} ({summary.totalNodes})
        </button>
        {VITALITY_BANDS.map((band) => (
          <button
            key={band}
            type="button"
            data-vitality-filter={band}
            onClick={() => onFilterChange(band)}
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full sidra-text-2xs font-medium border transition-colors",
              activeFilter === band
                ? "bg-primary/15 text-primary border-primary"
                : "bg-background text-muted-foreground border-border hover:text-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: VITALITY_PALETTE[band].fillColor }}
            />
            <span>
              {t(`constellation.vitality.${band}`)} ({summary.byVitality[band]})
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
