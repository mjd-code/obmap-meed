import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  Globe,
  RefreshCw,
  Settings2,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Switch } from "@/global/ui/switch";
import { PUBLIC_FORMAT_OPTIONS } from "@/domains/collaboration/shared/utils/shareRoleLabels";
import type { PresentationLens } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { useShareAccessVersionsController } from "@/domains/collaboration/shared/hooks/useShareAccessVersionsController";

type Controller = ReturnType<typeof useShareAccessVersionsController>;

export function SharePopoverPublishTab({ c }: { c: Controller }) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isPublished =
    c.policySummary.isPubliclyReadable || Boolean(c.latestSnapshotWork);
  const isListedOnExplore = c.activeVisibility === "public_listed";

  const handleCopyPublicUrl = () => {
    void navigator.clipboard?.writeText(c.livePublicUrl).catch(() => undefined);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1400);
  };

  return (
    <div className="flex flex-col" data-testid="share-popover-publish-tab">
      <div className="p-3.5 space-y-3.5 max-h-[380px] overflow-y-auto">
        {!isPublished ? (
          <div className="text-center py-3 px-2 space-y-3">
            <div className="mx-auto h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <Globe className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Publish to web</p>
              <p className="sidra-text-2xs text-muted-foreground leading-relaxed">
                Share a live, read-only page on the web with anyone — with optional
                citations and forkable templates.
              </p>
            </div>
            <div className="text-left space-y-1">
              <label
                htmlFor="share-popover-format-init"
                className="sidra-text-2xs font-medium text-muted-foreground"
              >
                Public Format
              </label>
              <select
                id="share-popover-format-init"
                value={c.activeLens}
                onChange={(e) => c.updateLens(e.target.value as PresentationLens)}
                className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
              >
                {PUBLIC_FORMAT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} — {f.description}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              size="sm"
              data-testid="publish-snapshot-btn"
              disabled={c.isPublishingSnapshot}
              onClick={() => {
                if (c.activeVisibility === "private" || c.activeVisibility === "shared") {
                  c.updateVisibility("public_listed");
                }
                c.handleRequestPublish();
              }}
              className="w-full h-8 text-xs gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {c.isPublishingSnapshot ? "Publishing..." : "Publish to web"}
            </Button>
          </div>
        ) : (
          <>
            {/* Live status & URL bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="text-xs font-semibold text-foreground">Live on web</span>
                  {c.latestSnapshotWork && (
                    <Badge variant="outline" className="sidra-text-2xs font-mono">
                      v{c.latestSnapshotWork.version_number}
                    </Badge>
                  )}
                </div>
                {c.unpublishedChanges.hasChanges && (
                  <Badge
                    variant="warning"
                    data-testid="unpublished-changes-pill"
                    className="sidra-text-2xs"
                  >
                    Unpublished edits
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-1">
                <input
                  type="text"
                  readOnly
                  aria-label="Published public URL"
                  value={c.livePublicUrl}
                  className="flex-1 min-w-0 bg-transparent px-1.5 sidra-text-2xs font-mono text-foreground focus:outline-none truncate"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 shrink-0"
                  aria-label="Copy public URL"
                  onClick={handleCopyPublicUrl}
                >
                  {copiedUrl ? (
                    <Check className="h-3 w-3 text-success" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={c.unpublishedChanges.hasChanges ? "default" : "secondary"}
                  data-testid="publish-snapshot-btn"
                  disabled={c.isPublishingSnapshot}
                  onClick={c.handleRequestPublish}
                  className="flex-1 h-7 text-xs gap-1.5"
                >
                  <RefreshCw className="h-3 w-3" />
                  {c.isPublishingSnapshot
                    ? "Publishing..."
                    : c.unpublishedChanges.hasChanges
                      ? "Update live"
                      : "Publish new release"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="drawer-preview-public-btn"
                  className="h-7 px-2.5 text-xs gap-1 shrink-0"
                  onClick={() => {
                    c.setPreviewTarget(null);
                    c.setPreviewPublicOpen(true);
                  }}
                >
                  <Eye className="h-3 w-3" />
                  View
                </Button>
              </div>
            </div>

            {/* Compact Publish Options */}
            <div className="rounded-lg border border-border/80 divide-y divide-border/60 bg-card/50">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="text-xs text-foreground">Public Format</span>
                <select
                  aria-label="Public Format"
                  data-testid="share-public-format-select"
                  value={c.activeLens}
                  onChange={(e) => c.updateLens(e.target.value as PresentationLens)}
                  className="h-6 rounded border border-border bg-background px-1.5 sidra-text-2xs font-medium text-foreground capitalize"
                >
                  {PUBLIC_FORMAT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer">
                <span>Listed on Sidra Explore</span>
                <Switch
                  aria-label="Listed on Sidra Explore"
                  checked={isListedOnExplore}
                  onCheckedChange={(checked) =>
                    c.updateVisibility(checked ? "public_listed" : "public_unlisted")
                  }
                />
              </label>

              <label className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer">
                <span>
                  Allow citation{" "}
                  <span className="sidra-text-2xs text-muted-foreground font-mono">
                    ({c.publishing.license})
                  </span>
                </span>
                <Switch
                  aria-label="Allow citation"
                  checked={c.publishing.allow_citation}
                  onCheckedChange={(allow_citation) =>
                    c.patchPublishing({ allow_citation })
                  }
                />
              </label>

              <label className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer">
                <span>Allow fork</span>
                <Switch
                  aria-label="Allow fork"
                  checked={c.publishing.allow_fork}
                  onCheckedChange={(allow_fork) => c.patchPublishing({ allow_fork })}
                />
              </label>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="share-unpublish-btn"
              onClick={c.handleUnpublish}
              className="w-full h-7 text-xs text-muted-foreground hover:text-destructive"
            >
              Unpublish from web
            </Button>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-t border-border/70 bg-muted/20">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-testid="share-open-advanced-settings"
          onClick={() => c.openFullSettings("vault_sharing")}
          className="h-7 px-2 sidra-text-2xs text-muted-foreground hover:text-foreground gap-1.5 w-full justify-between"
        >
          <span className="flex items-center gap-1.5">
            <Settings2 className="h-3.5 w-3.5" />
            Advanced &amp; Site Settings
          </span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
