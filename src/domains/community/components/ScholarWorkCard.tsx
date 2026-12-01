import { GitBranch, ScrollText, Sparkles } from "lucide-react";
import { CommunitySvgThumbnail } from "@/domains/community/components/CommunitySvgThumbnail";
import type { CommunityArtifactItem } from "@/domains/community/shared/utils/communityCatalogData";
import type {
  CurriculumLineageInfo,
  StruggleLogEntry,
} from "@/domains/community/shared/utils/proofOfWorkUtils";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";

interface ScholarWorkCardProps {
  card: CommunityArtifactItem;
  lineage: CurriculumLineageInfo | null;
  struggleLog: readonly StruggleLogEntry[];
  onOpenQuickPeek: (artifactId: string) => void;
}

/**
 * Published Work card on Scholar Profile (`Works` tab) displaying version badge,
 * real Curriculum Proof-of-Work Lineage, Struggle Log badge, and Sparks count.
 */
export function ScholarWorkCard({
  card,
  lineage,
  struggleLog,
  onOpenQuickPeek,
}: ScholarWorkCardProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      data-scholar-work-id={card.id}
      onClick={() => onOpenQuickPeek(card.id)}
      className="text-left rounded-2xl border border-border/80 bg-card hover:border-primary/45 p-4 space-y-3 transition-all flex flex-col justify-between"
    >
      <div className="space-y-3">
        <CommunitySvgThumbnail kind={card.svgKind} compact className="rounded-xl" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="outline" className="sidra-text-2xs capitalize">
              Format: {card.lens}
            </Badge>
            {typeof card.versionNumber === "number" && card.versionNumber >= 1 && (
              <Badge variant="outline" className="sidra-text-2xs font-mono">
                v{card.versionNumber}
              </Badge>
            )}
            {card.workSource === "note" && (
              <Badge variant="info" className="sidra-text-2xs">Note Work</Badge>
            )}
            <Badge variant={card.presetOrigin === "community_preset" ? "info" : "secondary"} className="sidra-text-2xs">
              {card.presetOrigin === "community_preset" ? "Community" : "Core"}
            </Badge>
          </div>
          <span className="sidra-text-2xs text-muted-foreground shrink-0">{card.updatedAt}</span>
        </div>

        <div>
          <h3 className="text-sm font-semibold line-clamp-1 text-foreground">{card.title}</h3>
          <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{card.excerpt}</p>
        </div>
      </div>

      {(lineage || struggleLog.length > 0 || (typeof card.sparksCount === "number" && card.sparksCount > 0)) && (
        <div className="pt-2 border-t border-border/50 flex flex-wrap items-center gap-1.5">
          {lineage && (
            <Badge
              variant="info"
              data-testid="work-curriculum-lineage"
              className="sidra-text-2xs gap-1 max-w-full"
            >
              <GitBranch className="h-3 w-3 shrink-0" />
              <span className="truncate">{lineage.sourceTitle}</span>
            </Badge>
          )}
          {struggleLog.length > 0 && (
            <Badge
              variant="warning"
              data-testid="work-struggle-log-badge"
              className="sidra-text-2xs gap-1"
            >
              <ScrollText className="h-3 w-3 shrink-0" />
              <span>{t("works.struggleLogCount", { count: struggleLog.length })}</span>
            </Badge>
          )}
          {typeof card.sparksCount === "number" && card.sparksCount > 0 && (
            <Badge variant="outline" className="sidra-text-2xs gap-1">
              <Sparkles className="h-3 w-3 text-primary" />
              <span>{card.sparksCount}</span>
            </Badge>
          )}
        </div>
      )}
    </button>
  );
}
