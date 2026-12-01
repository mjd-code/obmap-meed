import { useEffect, useMemo, useState } from 'react';
import { Brain, CheckCircle2, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { HelpHint } from '@/global/components/HelpHint';
import { useInterfaceProfile, useTranslation } from '@/global/i18n';
import { useVaultStore } from '@/global/stores';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import {
  getNodeRecallSchedulesSync,
  recordQuickRecallReviewSync,
} from '@/domains/vault/shared/api/SidraAssetsDB';
import {
  computeRecallVitality,
  extractRecallCardsFromMarkdown,
  selectDueCards,
  type QuickRecallRating,
} from '@/domains/workspace/shared/utils/spacedRepetitionEngine';
import { getWorkspaceModeContract } from '@/domains/workspace/shared/utils/workspaceModeContracts';

export interface StudyQuickRecallPanelProps {
  nodeId: string;
  content: string;
  backlinksCount?: number;
}

const RATING_OPTIONS: readonly QuickRecallRating[] = ['hazy', 'clear', 'crystal_clear'];

/**
 * Contextual 30-90s Quick Recall & Scope C Vitality widget (`learning-tools.md` AC-2, AC-4, AC-5).
 * Strictly isolated to `Study` Mode and never mutates Markdown source content.
 */
export function StudyQuickRecallPanel({
  nodeId,
  content,
  backlinksCount = 0,
}: StudyQuickRecallPanelProps) {
  const { t } = useTranslation();
  const { interfaceProfile } = useInterfaceProfile();
  const primaryMode = useSidraConfigStore((s) => s.config.mode.primary_mode);
  const vaultId = useVaultStore((s) => s.currentVaultId) || 'local-default';

  const contract = useMemo(() => getWorkspaceModeContract(primaryMode), [primaryMode]);
  const [expanded, setExpanded] = useState(() => interfaceProfile !== 'minimal');
  const [revealed, setRevealed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setExpanded(interfaceProfile !== 'minimal');
  }, [interfaceProfile]);

  useEffect(() => {
    setRevealed(false);
  }, [nodeId]);

  const cards = useMemo(
    () => extractRecallCardsFromMarkdown(nodeId, content),
    [content, nodeId],
  );

  const schedules = useMemo(() => {
    void revision;
    return getNodeRecallSchedulesSync(vaultId, nodeId);
  }, [nodeId, revision, vaultId]);

  const scheduleMap = useMemo(
    () => Object.fromEntries(schedules.map((s) => [s.cardId, s])),
    [schedules],
  );

  const dueCards = useMemo(
    () => selectDueCards(cards, scheduleMap),
    [cards, scheduleMap],
  );

  const vitality = useMemo(
    () =>
      computeRecallVitality({
        schedules,
        incomingCitationsCount: backlinksCount,
      }),
    [backlinksCount, schedules],
  );

  // Strict 3 Anti-Bloat Guardrail: NEVER leak into Freeform, Atlas, or Studio modes
  if (contract.id !== 'study') {
    return null;
  }

  const activeCard = dueCards[0] ?? null;

  const handleRate = (rating: QuickRecallRating) => {
    if (!activeCard) return;
    recordQuickRecallReviewSync(vaultId, activeCard, rating);
    setRevealed(false);
    setRevision((r) => r + 1);
  };

  if (!expanded) {
    return (
      <div
        className="mb-3 flex items-center justify-between rounded-lg border border-primary/25 bg-primary/5 px-3 py-1.5"
        data-testid="study-quick-recall-compact"
      >
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-1.5 text-xs gap-1.5"
          data-testid="quick-recall-expand-btn"
          onClick={() => setExpanded(true)}
        >
          <ChevronRight className="h-3.5 w-3.5" />
          <Brain className="h-3.5 w-3.5 text-primary" />
          <span>{t('recall.compactToggle', { due: dueCards.length })}</span>
        </Button>
      </div>
    );
  }

  return (
    <div
      className="mb-4 rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2.5"
      data-testid="study-quick-recall-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {interfaceProfile === 'minimal' && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              onClick={() => setExpanded(false)}
              aria-label="Collapse Quick Recall"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
          )}
          <Brain className="h-4 w-4 text-primary shrink-0" />
          <span className="sidra-text-xs font-semibold text-foreground">{t('recall.title')}</span>
          <HelpHint topic="quick-recall" />
          <Badge variant="outline" className="sidra-text-2xs font-mono">
            {t('recall.scopeCBadge')}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <Badge
            variant="secondary"
            className="sidra-text-2xs font-medium"
            style={{ borderColor: vitality.borderColor }}
            data-testid="quick-recall-vitality-badge"
          >
            <Sparkles className="h-3 w-3 mr-1" style={{ color: vitality.fillColor }} />
            {t('recall.vitalityLabel', { band: vitality.band })} ·{' '}
            {t('recall.halfLifeDays', { days: Math.round(vitality.halfLifeDays) })}
          </Badge>
          <Badge variant="outline" className="sidra-text-2xs">
            {t('recall.dueCount', { count: dueCards.length })}
          </Badge>
        </div>
      </div>

      {cards.length === 0 ? (
        <p className="sidra-text-2xs text-muted-foreground">{t('recall.noCards')}</p>
      ) : !activeCard ? (
        <div className="flex items-center gap-1.5 sidra-text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{t('recall.allCaughtUp')}</span>
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-card p-3 space-y-2.5" data-testid="quick-recall-card">
          <p className="text-sm font-medium text-foreground">{activeCard.prompt}</p>
          {revealed ? (
            <div className="space-y-2.5">
              <div
                className="rounded-md border border-border/70 bg-muted/40 px-2.5 py-2 text-xs text-foreground"
                data-testid="quick-recall-answer"
              >
                {activeCard.answer}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {RATING_OPTIONS.map((rating) => (
                  <Button
                    key={rating}
                    type="button"
                    size="sm"
                    variant={rating === 'crystal_clear' ? 'default' : 'outline'}
                    data-recall-rate={rating}
                    onClick={() => handleRate(rating)}
                    className="h-7 text-xs"
                  >
                    {t(`recall.rate.${rating}` as const)}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="quick-recall-show-answer-btn"
              onClick={() => setRevealed(true)}
              className="h-7 text-xs"
            >
              {t('recall.showAnswer')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
