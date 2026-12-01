import { useMemo, useState } from "react";
import { Check, Copy, Quote } from "lucide-react";
import { toast } from "sonner";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/global/ui/popover";
import { cn } from "@/global/utils";
import {
  buildCitationBundle,
  type CitationFormatId,
  type CitationFormatterInput,
} from "@/domains/community/shared/utils/citationFormatter";

const CITATION_FORMATS: readonly CitationFormatId[] = [
  "sidra",
  "apa",
  "mla",
  "chicago",
  "bibtex",
];

interface CiteWorkPopoverProps extends CitationFormatterInput {
  mode?: "inline" | "popover";
  className?: string;
}

/**
 * 1-Click Work Citation panel/popover supporting Sidra Wikilink, APA, MLA, Chicago,
 * and BibTeX pinned to `?v=N` immutable snapshots when available.
 */
export function CiteWorkPopover({
  mode = "inline",
  className,
  ...input
}: CiteWorkPopoverProps) {
  const { t } = useTranslation();
  const [format, setFormat] = useState<CitationFormatId>("sidra");
  const [copied, setCopied] = useState(false);

  const bundle = useMemo(() => buildCitationBundle(input), [input]);
  const activeText = bundle.formats[format];

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(activeText);
      setCopied(true);
      toast.success(t("cite.copied", { format: t(`cite.format.${format}`) }));
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(t("cite.copy"));
    }
  };

  const body = (
    <div
      data-testid="cite-work-panel"
      className={cn("rounded-xl border border-border bg-muted/25 p-3 space-y-2.5", className)}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <Quote className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="sidra-text-xs font-semibold text-foreground">{t("cite.title")}</span>
          <HelpHint topic="cite-work" />
        </div>
        {typeof input.versionNumber === "number" && input.versionNumber >= 1 && (
          <Badge variant="outline" className="sidra-text-2xs font-mono">
            {t("cite.versionPinned", { version: Math.floor(input.versionNumber) })}
          </Badge>
        )}
      </div>

      <div
        role="tablist"
        aria-label={t("cite.title")}
        className="flex flex-wrap items-center gap-1"
      >
        {CITATION_FORMATS.map((fmt) => (
          <button
            key={fmt}
            type="button"
            role="tab"
            aria-selected={format === fmt}
            data-cite-format={fmt}
            onClick={() => setFormat(fmt)}
            className={cn(
              "px-2 py-0.5 rounded-md sidra-text-2xs font-medium border transition-colors",
              format === fmt
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:text-foreground",
            )}
          >
            {t(`cite.format.${fmt}`)}
          </button>
        ))}
      </div>

      <pre
        data-testid="cite-work-output"
        className="rounded-md bg-background border border-border px-2.5 py-2 sidra-text-2xs font-mono text-foreground/95 whitespace-pre-wrap break-all max-h-36 overflow-y-auto"
      >
        {activeText}
      </pre>

      <div className="flex items-center justify-between gap-2">
        <span className="sidra-text-2xs text-muted-foreground font-mono truncate">
          {bundle.canonicalPath}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid="cite-work-copy-btn"
          className="h-7 px-2.5 sidra-text-2xs gap-1 shrink-0"
          onClick={() => void handleCopy()}
        >
          {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
          {t("cite.copy")}
        </Button>
      </div>
    </div>
  );

  if (mode === "inline") {
    return body;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid="cite-work-popover-trigger"
          className={cn("h-8 rounded-full text-xs gap-1.5", className)}
        >
          <Quote className="h-3.5 w-3.5 text-primary" />
          <span>{t("cite.button")}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 sm:w-96 p-0 border-0 bg-transparent shadow-none">
        {body}
      </PopoverContent>
    </Popover>
  );
}
