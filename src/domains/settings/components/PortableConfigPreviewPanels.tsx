import { Badge } from "@/global/ui/badge";
import type { JsonDiffEntry } from "@/domains/settings/shared/utils/configPortabilityService";
import type { SummaryBlockTopic } from "@/domains/settings/components/PortableJsonConfigEditor";

interface PortableConfigPreviewPanelsProps {
  scope: "personal" | "vault";
  configView: "raw" | "visual" | "diff";
  summaryBlocks: readonly SummaryBlockTopic[];
  diffs: readonly JsonDiffEntry[];
}

export function PortableConfigPreviewPanels({
  scope,
  configView,
  summaryBlocks,
  diffs,
}: PortableConfigPreviewPanelsProps) {
  if (configView === "visual") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5" data-testid={`visual-config-blocks-${scope}`}>
        {summaryBlocks.map((topic) => (
          <div key={topic.block} className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-1">
            <p className="text-xs font-semibold text-foreground">{topic.title}</p>
            <p className="sidra-text-2xs text-muted-foreground leading-relaxed">{topic.description}</p>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {topic.exampleKeys.map((k) => (
                <Badge key={k} variant="outline" className="sidra-text-2xs font-mono px-1.5 py-0">
                  {k}
                </Badge>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (configView === "diff") {
    return (
      <div className="rounded-lg border border-border bg-background/70 p-3 space-y-1.5" data-testid={`diff-config-preview-${scope}`}>
        {diffs.length === 0 ? (
          <p className="sidra-text-xs text-muted-foreground">No pending changes vs active {scope} config.</p>
        ) : (
          diffs.map((d) => (
            <div key={d.path} className="rounded border border-border/60 bg-card/50 px-2.5 py-1.5 font-mono sidra-text-2xs">
              <span className="font-semibold text-foreground">{d.path}</span>
              <div className="text-destructive truncate">- {d.before}</div>
              <div className="text-success truncate">+ {d.after}</div>
            </div>
          ))
        )}
      </div>
    );
  }

  return null;
}
