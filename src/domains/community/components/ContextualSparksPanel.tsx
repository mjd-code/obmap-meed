import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { SocialWorksService, type WorkSparkRow } from "@/domains/community/shared/api/SocialWorksService";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import {
  SPARK_INTENTS,
  summarizeWorkSparks,
} from "@/domains/community/shared/utils/contextualSparksUtils";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Input } from "@/global/ui/input";
import { cn } from "@/global/utils";
import type { SparkIntent } from "@/domains/auth/shared/api/policyEngine";

interface ContextualSparksPanelProps {
  artifactId: string;
  publishedWorkId?: string | null;
  targetNoteSlug?: string | null;
  initialSparks?: readonly WorkSparkRow[];
  initialTotalCount?: number | null;
  className?: string;
}

/**
 * Interactive Contextual Sparks selector & breakdown (`spark_intent` enum,
 * 1 per user+work+intent, zero `"Lens"` terminology, real counts only).
 */
export function ContextualSparksPanel({
  artifactId,
  publishedWorkId,
  targetNoteSlug,
  initialSparks,
  initialTotalCount = null,
  className,
}: ContextualSparksPanelProps) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const localSparks = useCommunityStore((s) => s.contextualSparksByWork[artifactId]);
  const toggleContextualSpark = useCommunityStore((s) => s.toggleContextualSpark);

  const [dbSparks, setDbSparks] = useState<WorkSparkRow[]>(() =>
    initialSparks ? [...initialSparks] : [],
  );
  const [excerptDraft, setExcerptDraft] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (initialSparks) {
      setDbSparks([...initialSparks]);
      return;
    }
    if (!publishedWorkId) {
      setDbSparks([]);
      return;
    }
    let cancelled = false;
    void SocialWorksService.listWorkSparks([publishedWorkId])
      .then((rows) => {
        if (!cancelled) setDbSparks(rows);
      })
      .catch(() => {
        if (!cancelled) setDbSparks([]);
      });
    return () => {
      cancelled = true;
    };
  }, [initialSparks, publishedWorkId]);

  const summary = useMemo(
    () => summarizeWorkSparks(dbSparks, user?.id ?? null, localSparks),
    [dbSparks, localSparks, user?.id],
  );

  const displayTotal =
    summary.totalCount > 0
      ? summary.totalCount
      : typeof initialTotalCount === "number" && initialTotalCount > 0
        ? initialTotalCount
        : null;

  const handleToggleIntent = async (intent: SparkIntent) => {
    if (isBusy) return;
    setIsBusy(true);
    const wasActive = summary.viewerIntents.includes(intent);
    try {
      const res = await toggleContextualSpark({
        artifactId,
        publishedWorkId,
        userId: user?.id ?? null,
        sparkIntent: intent,
        targetNoteSlug,
        noteExcerpt: wasActive ? null : excerptDraft,
        currentlyActive: wasActive,
      });

      if (wasActive) {
        setDbSparks((prev) =>
          prev.filter(
            (r) => !(r.user_id === (user?.id ?? "local-viewer") && r.spark_intent === intent),
          ),
        );
        toast.info(t("sparks.toggledOff", { intent: t(`sparks.intent.${intent}`) }));
      } else {
        if (excerptDraft.trim()) setExcerptDraft("");
        if (publishedWorkId && res.persistedToDb) {
          const fresh = await SocialWorksService.listWorkSparks([publishedWorkId]).catch(() => null);
          if (fresh) setDbSparks(fresh);
        }
        toast.success(t("sparks.toggledOn", { intent: t(`sparks.intent.${intent}`) }));
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section
      data-testid="contextual-sparks-panel"
      className={cn("rounded-xl border border-border bg-muted/20 p-3 space-y-2.5", className)}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="sidra-text-xs font-semibold text-foreground">{t("sparks.title")}</span>
          <HelpHint topic="contextual-sparks" />
        </div>
        {displayTotal !== null && (
          <Badge variant="outline" className="sidra-text-2xs">
            {t("sparks.totalLabel", { count: displayTotal })}
          </Badge>
        )}
      </div>

      <Input
        value={excerptDraft}
        onChange={(e) => setExcerptDraft(e.target.value)}
        data-testid="spark-excerpt-input"
        aria-label={t("sparks.excerptPlaceholder")}
        placeholder={t("sparks.excerptPlaceholder")}
        maxLength={240}
        className="h-8 text-xs bg-background"
      />

      <div className="grid grid-cols-2 gap-1.5">
        {SPARK_INTENTS.map((intent) => {
          const active = summary.viewerIntents.includes(intent);
          const count = summary.countsByIntent[intent];
          return (
            <button
              key={intent}
              type="button"
              disabled={isBusy}
              aria-pressed={active}
              data-spark-intent={intent}
              onClick={() => void handleToggleIntent(intent)}
              className={cn(
                "flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left sidra-text-2xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background/80 text-muted-foreground hover:text-foreground hover:border-primary/40",
              )}
            >
              <span className="truncate">{t(`sparks.intent.${intent}`)}</span>
              {count > 0 && (
                <span className="font-mono text-foreground shrink-0">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {summary.recentExcerpts.length > 0 ? (
        <div data-testid="contextual-spark-excerpts" className="space-y-1.5 pt-1 border-t border-border/60">
          <p className="sidra-text-2xs font-semibold text-muted-foreground">
            {t("sparks.recentNotesHeading")}
          </p>
          {summary.recentExcerpts.slice(0, 3).map((item) => (
            <div
              key={item.id}
              data-spark-excerpt-id={item.id}
              className="rounded-md bg-background/80 border border-border/60 px-2.5 py-1.5 space-y-0.5"
            >
              <span className="sidra-text-2xs font-medium text-primary">
                {t(`sparks.intent.${item.sparkIntent}`)}
              </span>
              <p className="sidra-text-2xs text-foreground/90 italic">"{item.noteExcerpt}"</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="sidra-text-2xs text-muted-foreground">{t("sparks.empty")}</p>
      )}
    </section>
  );
}
