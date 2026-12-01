import { Bookmark, CheckCircle2, Hash, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { normalizePublicHandle } from "@/domains/community/shared/utils/reservedSlugs";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import { formatTopicTag } from "@/domains/community/shared/utils/topicHubUtils";
import type { CommunityArtifactItem } from "@/domains/community/shared/utils/communityCatalogData";
import { CommunitySvgThumbnail } from "@/domains/community/components/CommunitySvgThumbnail";

interface ExploreArtifactCardProps {
  card: CommunityArtifactItem;
  isSparked: boolean;
  isBookmarked: boolean;
  onToggleSpark: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onOpenQuickPeek: (card: CommunityArtifactItem) => void;
  onSelectTopic?: (topic: string) => void;
  onOpenSparks?: (card: CommunityArtifactItem) => void;
}

const LENS_BADGE: Record<CommunityArtifactItem["lens"], string> = {
  atlas: "Atlas",
  publication: "Publication",
  course: "Course",
  template: "Template",
};

export function ExploreArtifactCard({
  card,
  isSparked,
  isBookmarked,
  onToggleSpark,
  onToggleBookmark,
  onOpenQuickPeek,
  onSelectTopic,
  onOpenSparks,
}: ExploreArtifactCardProps) {
  const cleanHandle = normalizePublicHandle(card.authorHandle);
  const topicTag = formatTopicTag(card.topic);
  const localSparkCount = useCommunityStore(
    (s) => s.contextualSparksByWork[card.id]?.length ?? 0,
  );
  const combinedSparkCount = Math.max(
    card.sparksCount ?? 0,
    localSparkCount > 0 ? localSparkCount : isSparked ? 1 : 0,
  );

  return (
    <article
      data-artifact-id={card.id}
      data-artifact-lens={card.lens}
      className="rounded-2xl border border-border/80 bg-card hover:border-primary/45 hover:shadow-sm transition-all flex flex-col justify-between overflow-hidden group"
    >
      <button type="button" onClick={() => onOpenQuickPeek(card)} className="text-left flex-1 flex flex-col">
        <div className="relative p-3 pb-0">
          {card.format === "article" ? (
            <div className="rounded-xl border border-border/60 bg-muted/50 p-4 h-40 flex items-center justify-center text-center">
              <p className="text-sm text-foreground/90 leading-relaxed line-clamp-3">
                "{card.slideSummaries[0]}"
              </p>
            </div>
          ) : (
            <CommunitySvgThumbnail kind={card.svgKind} className="h-40 rounded-xl" />
          )}

          <div className="absolute top-5 left-5 right-5 flex items-center justify-between gap-1.5">
            <Badge
              variant={card.lens === "course" ? "info" : card.lens === "template" ? "warning" : "secondary"}
              className="sidra-text-2xs backdrop-blur-sm"
            >
              {card.lens === "course" && typeof card.lmsProgress === "number"
                ? `Course · ${card.lmsProgress}%`
                : LENS_BADGE[card.lens]}
            </Badge>

            <div className="flex items-center gap-1">
              {typeof card.versionNumber === "number" && card.versionNumber >= 1 && (
                <Badge variant="outline" className="sidra-text-2xs font-mono backdrop-blur-sm bg-background/85">
                  v{card.versionNumber}
                </Badge>
              )}
              <Badge
                variant={card.presetOrigin === "community_preset" ? "default" : "outline"}
                className="sidra-text-2xs backdrop-blur-sm bg-background/80"
              >
                {card.presetOrigin === "community_preset" ? "Community Preset" : "Core Preset"}
              </Badge>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-1.5">
          <h3 className="text-sm font-semibold tracking-tight line-clamp-1 group-hover:text-primary transition-colors">
            {card.title}
          </h3>
          <p className="text-xs text-muted-foreground line-clamp-2">{card.excerpt}</p>
        </div>
      </button>

      {topicTag && (
        <div className="px-4 pb-2 flex items-center gap-1.5">
          {onSelectTopic ? (
            <button
              type="button"
              data-topic-tag={topicTag}
              onClick={() => onSelectTopic(card.topic)}
              className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 hover:border-primary/50 hover:text-primary px-2 py-0.5 sidra-text-2xs font-mono text-muted-foreground transition-colors"
            >
              <Hash className="h-2.5 w-2.5" /> {topicTag}
            </button>
          ) : (
            <Badge variant="outline" className="sidra-text-2xs font-mono gap-1">
              <Hash className="h-2.5 w-2.5" /> {topicTag}
            </Badge>
          )}
        </div>
      )}

      <div className="px-4 py-2.5 border-t border-border/50 bg-muted/20 flex items-center justify-between gap-2">
        <Link
          to={`/@${cleanHandle}`}
          className="flex items-center gap-1.5 min-w-0 hover:text-primary transition-colors"
        >
          <span className="text-xs text-muted-foreground hover:text-primary truncate">{card.authorHandle}</span>
          {card.verifiedScholar && <CheckCircle2 className="h-3.5 w-3.5 text-info shrink-0" />}
        </Link>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant={isSparked || localSparkCount > 0 ? "secondary" : "ghost"}
            size="sm"
            aria-label={`Spark ${card.title}`}
            className={cn(
              "h-7 px-2 sidra-text-2xs gap-1 rounded-full",
              (isSparked || localSparkCount > 0) && "text-primary",
            )}
            onClick={() => (onOpenSparks ? onOpenSparks(card) : onToggleSpark(card.id))}
          >
            <Sparkles className="h-3 w-3" />
            {combinedSparkCount > 0 && <span>{combinedSparkCount}</span>}
          </Button>
          <Button
            type="button"
            variant={isBookmarked ? "secondary" : "ghost"}
            size="icon-sm"
            className={cn("rounded-full", isBookmarked && "text-warning")}
            onClick={() => onToggleBookmark(card.id)}
            aria-label={`Bookmark ${card.title}`}
          >
            <Bookmark className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </article>
  );
}
