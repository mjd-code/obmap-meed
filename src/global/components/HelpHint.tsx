import { HelpCircle } from 'lucide-react';
import { useTranslation, type HelpTopicId, type TranslationKey } from '@/global/i18n';
import { Button } from '@/global/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/global/ui/popover';
import { cn } from '@/global/utils';

export interface HelpHintProps {
  topic: HelpTopicId;
  className?: string;
}

/**
 * Accessible contextual micro-help popover (`templates-and-i18n.md` AC-4).
 * Localized live via `useTranslation()` (`en` default / `id` toggle) and supports
 * click, Tab focus, Enter/Space open, and Escape close via Radix Popover.
 */
export function HelpHint({ topic, className }: HelpHintProps) {
  const { t } = useTranslation();
  const title = t(`help.${topic}.title` as TranslationKey);
  const body = t(`help.${topic}.body` as TranslationKey);
  const example = t(`help.${topic}.example` as TranslationKey);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-testid={`help-hint-${topic}`}
          data-help-hint-topic={topic}
          aria-label={t('help.triggerLabel', { topic: title })}
          className={cn(
            'h-5 w-5 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 shrink-0 p-0',
            className,
          )}
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        data-testid={`help-hint-content-${topic}`}
        className="w-72 p-3 space-y-1.5 text-left"
      >
        <p className="sidra-text-xs font-semibold text-foreground">{title}</p>
        <p className="sidra-text-2xs text-muted-foreground leading-relaxed">{body}</p>
        <p className="sidra-text-2xs text-foreground/90 rounded-md bg-muted/50 px-2 py-1">
          <span className="font-semibold text-primary">{t('help.examplePrefix')}</span> {example}
        </p>
      </PopoverContent>
    </Popover>
  );
}
