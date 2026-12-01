import { useMemo, useState } from "react";
import { ArrowRight, Hash, Sparkles, X } from "lucide-react";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import type { CitationRelationType } from "@/domains/auth/shared/api/policyEngine";
import type { TopicHubSummary } from "@/domains/community/shared/utils/topicHubUtils";

const RELATION_FILTERS: readonly ("all" | CitationRelationType)[] = [
  "all",
  "supports",
  "refutes",
  "extends",
  "cites",
];

const RELATION_BADGE_VARIANT: Record<CitationRelationType, "success" | "destructive" | "info" | "secondary"> = {
  supports: "success",
  refutes: "destructive",
  extends: "info",
  cites: "secondary",
};

interface ExploreTopicHubPanelProps {
  summary: TopicHubSummary;
  onClearTopic: () => void;
}

/**
 * Topic Hub banner & semantic cross-vault claims browser (`topic:<slug>`) on `/explore`.
 */
export function ExploreTopicHubPanel({
  summary,
  onClearTopic,
}: ExploreTopicHubPanelProps) {
  const { t } = useTranslation();
  const [relationFilter, setRelationFilter] = useState<"all" | CitationRelationType>("all");

  const filteredClaims = useMemo(
    () =>
      relationFilter === "all"
        ? summary.claims
        : summary.claims.filter((c) => c.relationType === relationFilter),
    [relationFilter, summary.claims],
  );

  return (
    <section
      data-testid="explore-topic-hub-panel"
      data-topic-slug={summary.topicSlug}
      className="rounded-2xl border border-primary/30 bg-card/90 p-4 sm:p-5 space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="info" className="sidra-text-2xs font-mono gap-1">
              <Hash className="h-3 w-3" /> {summary.topicTag}
            </Badge>
            <h2 className="text-sm sm:text-base font-semibold text-foreground">
              {t("explore.topicHub.heading")}
            </h2>
            <HelpHint topic="topic-hub" />
          </div>
          <p className="sidra-text-xs text-muted-foreground">{t("explore.topicHub.subtitle")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="sidra-text-2xs">
            {t("explore.topicHub.worksMetric", { count: summary.workCount })}
          </Badge>
          <Badge variant="outline" className="sidra-text-2xs">
            {t("explore.topicHub.authorsMetric", { count: summary.authorCount })}
          </Badge>
          <Badge variant="outline" className="sidra-text-2xs">
            {t("explore.topicHub.citationsMetric", { count: summary.citationCount })}
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="topic-hub-clear-btn"
            onClick={onClearTopic}
            className="h-7 px-2.5 sidra-text-2xs gap-1"
          >
            <X className="h-3 w-3" /> {t("explore.topicHub.closeHub")}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {RELATION_FILTERS.map((rel) => {
          const count = rel === "all" ? summary.citationCount : (summary.countsByRelation[rel] ?? 0);
          return (
            <button
              key={rel}
              type="button"
              data-topic-relation={rel}
              onClick={() => setRelationFilter(rel)}
              className={cn(
                "px-2.5 py-1 rounded-full sidra-text-2xs font-medium border transition-colors",
                relationFilter === rel
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:text-foreground",
              )}
            >
              {rel === "all" ? t("explore.topicHub.filterAll") : t(`explore.topicHub.relation.${rel}`)} ({count})
            </button>
          );
        })}
      </div>

      {filteredClaims.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-3 sidra-text-xs text-muted-foreground flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>{t("explore.topicHub.emptyClaims")}</span>
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredClaims.map((claim) => (
            <div
              key={claim.id}
              data-topic-claim-id={claim.id}
              className="rounded-xl border border-border/80 bg-background/70 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Badge variant={RELATION_BADGE_VARIANT[claim.relationType]} className="sidra-text-2xs">
                  {t(`explore.topicHub.relation.${claim.relationType}`)}
                </Badge>
                <span className="sidra-text-2xs text-muted-foreground font-mono truncate">
                  {claim.sourceAuthorHandle} → {claim.targetAuthorHandle}
                </span>
              </div>
              <p className="text-xs font-medium text-foreground flex items-center gap-1.5 flex-wrap">
                <span className="truncate max-w-[160px]">{claim.sourceTitle}</span>
                <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="truncate max-w-[160px] text-primary">{claim.targetTitle}</span>
              </p>
              {claim.contextExcerpt && (
                <p className="sidra-text-2xs text-muted-foreground line-clamp-2 italic">
                  "{claim.contextExcerpt}"
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
