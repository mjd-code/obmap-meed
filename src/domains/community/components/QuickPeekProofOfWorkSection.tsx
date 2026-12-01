import { GitBranch, ScrollText } from "lucide-react";
import { Link } from "react-router-dom";
import type {
  CurriculumLineageInfo,
  StruggleLogEntry,
} from "@/domains/community/shared/utils/proofOfWorkUtils";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";

interface QuickPeekProofOfWorkSectionProps {
  lineage: CurriculumLineageInfo | null;
  struggleLog: readonly StruggleLogEntry[];
}

/**
 * Displays verified Proof-of-Work Curriculum Lineage (`curriculum_source_work_id`)
 * and genuine Struggle Log reflections inside Quick Peek (renders nothing if empty).
 */
export function QuickPeekProofOfWorkSection({
  lineage,
  struggleLog,
}: QuickPeekProofOfWorkSectionProps) {
  const { t } = useTranslation();

  if (!lineage && struggleLog.length === 0) return null;

  return (
    <div className="space-y-3">
      {lineage && (
        <div
          data-testid="quick-peek-lineage"
          className="rounded-xl border border-info/30 bg-info/5 p-3 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="sidra-text-xs font-semibold text-foreground inline-flex items-center gap-1.5">
              <GitBranch className="h-3.5 w-3.5 text-info" />
              <span>{t("works.lineageLabel")}</span>
              <HelpHint topic="proof-of-work" />
            </span>
            {lineage.sourceHandle && (
              <Badge variant="outline" className="sidra-text-2xs font-mono">
                {lineage.sourceHandle}
              </Badge>
            )}
          </div>
          {lineage.sourceUrl ? (
            <Link
              to={lineage.sourceUrl}
              className="block text-xs font-medium text-primary hover:underline truncate"
            >
              {lineage.sourceTitle}
            </Link>
          ) : (
            <p className="text-xs font-medium text-foreground truncate">{lineage.sourceTitle}</p>
          )}
        </div>
      )}

      {struggleLog.length > 0 && (
        <div
          data-testid="quick-peek-struggle-log"
          className="rounded-xl border border-border/80 bg-muted/25 p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="sidra-text-xs font-semibold text-foreground inline-flex items-center gap-1.5">
              <ScrollText className="h-3.5 w-3.5 text-warning" />
              <span>{t("works.struggleLogTitle")}</span>
            </span>
            <Badge variant="outline" className="sidra-text-2xs">
              {t("works.struggleLogCount", { count: struggleLog.length })}
            </Badge>
          </div>
          <div className="space-y-1.5">
            {struggleLog.slice(0, 4).map((entry, idx) => (
              <div
                key={`${entry.obstacle}-${idx}`}
                className="rounded-lg bg-background/80 border border-border/60 px-2.5 py-2 space-y-0.5 sidra-text-2xs"
              >
                <p className="text-foreground font-medium">
                  {t("works.obstacleLabel")}: {entry.obstacle}
                </p>
                {entry.resolution && (
                  <p className="text-success">
                    {t("works.resolutionLabel")}: {entry.resolution}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
