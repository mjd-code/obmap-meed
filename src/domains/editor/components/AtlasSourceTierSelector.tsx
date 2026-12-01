import { HelpHint } from '@/global/components/HelpHint';
import { useTranslation } from '@/global/i18n';
import { cn } from '@/global/utils';
import {
  SOURCE_TIER_OPTIONS,
  type SourceTier,
} from '@/global/utils/noteTemplateBuilder';

export interface AtlasSourceTierSelectorProps {
  sourceTier: SourceTier | '';
  onSelectSourceTier: (next: SourceTier | '') => void;
}

/**
 * Non-blocking human-labeled `source_tier` selector for `Atlas` Inspector (`learning-tools.md` AC-8).
 * Hidden in `Interface Profile: Minimal` and compact view via parent `EditorModeContractBar`.
 */
export function AtlasSourceTierSelector({
  sourceTier,
  onSelectSourceTier,
}: AtlasSourceTierSelectorProps) {
  const { t } = useTranslation();

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      data-testid="atlas-source-tier-selector"
    >
      <span className="sidra-text-2xs text-muted-foreground">{t('atlas.sourceTier.label')}</span>
      <HelpHint topic="source-tier" />
      {SOURCE_TIER_OPTIONS.map((tier) => {
        const active = sourceTier === tier;
        return (
          <button
            key={tier}
            type="button"
            data-atlas-source-tier={tier}
            aria-pressed={active}
            onClick={() => onSelectSourceTier(active ? '' : tier)}
            className={cn(
              'rounded-md border px-2 py-0.5 sidra-text-2xs font-medium transition-colors',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {t(`atlas.sourceTier.${tier}` as const)}
          </button>
        );
      })}
    </div>
  );
}
