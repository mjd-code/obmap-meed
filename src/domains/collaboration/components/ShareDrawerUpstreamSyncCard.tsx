import { GitFork, RefreshCw, ShieldCheck, Unlink } from "lucide-react";
import { HelpHint } from "@/global/components/HelpHint";
import { translate, useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { useUpstreamSyncController } from "@/domains/collaboration/shared/hooks/useUpstreamSyncController";
import type { VcsStudioSnapshot } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import type { UpstreamNodeDiffStatus } from "@/domains/vcs/shared/utils/upstreamSyncEngine";

export interface ShareDrawerUpstreamSyncCardProps {
  vaultId: string;
  authorHandle: string;
  createSnapshot: (
    label: string,
    changedNodesCount: number,
    authorHandle?: string,
  ) => Promise<VcsStudioSnapshot>;
}

const STATUS_VARIANT: Record<
  UpstreamNodeDiffStatus,
  "default" | "secondary" | "warning" | "outline" | "success"
> = {
  upstream_added: "success",
  upstream_updated: "default",
  conflict: "warning",
  local_only: "secondary",
  unchanged: "outline",
};

/**
 * Non-Destructive Upstream Sync card (`share-access-versions.md` AC-4, `ADR-0032`).
 * Renders only for forked vaults, creating a Restore Point before any selective apply.
 */
export function ShareDrawerUpstreamSyncCard({
  vaultId,
  authorHandle,
  createSnapshot,
}: ShareDrawerUpstreamSyncCardProps) {
  const { t, locale } = useTranslation();
  const u = useUpstreamSyncController({
    vaultId,
    authorHandle,
    createSnapshot,
  });

  if (!u.lineage) return null;

  const isDetached = Boolean(u.lineage.detachedAt);
  const selectableItems =
    u.diffReport?.items.filter(
      (i) =>
        i.status === "upstream_added" ||
        i.status === "upstream_updated" ||
        i.status === "conflict" ||
        i.status === "local_only",
    ) ?? [];

  return (
    <div
      className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-2.5"
      data-testid="upstream-sync-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <GitFork className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-xs font-semibold">{t("upstream.title")}</span>
          <HelpHint topic="upstream-sync" />
        </div>
        <Badge
          variant={isDetached ? "outline" : "secondary"}
          className="sidra-text-2xs font-mono"
          data-testid="upstream-lineage-badge"
        >
          {isDetached
            ? t("upstream.detachedBadge")
            : translate("upstream.forkBadge", locale, {
                mode: u.lineage.forkMode,
                version: u.lineage.upstreamVersionNumber,
              })}
        </Badge>
      </div>

      <p className="sidra-text-2xs text-muted-foreground">
        {u.lineage.sourceTitle} · {u.lineage.sourceAuthorHandle}
      </p>

      {!isDetached && (
        <>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={u.isChecking}
              data-testid="upstream-check-btn"
              className="h-7 text-xs gap-1 flex-1"
              onClick={() => void u.checkUpstreamUpdates()}
            >
              <RefreshCw className="h-3 w-3" />
              {u.isChecking ? t("upstream.checkingBtn") : t("upstream.checkBtn")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              data-testid="upstream-detach-btn"
              className="h-7 text-xs gap-1 text-muted-foreground hover:text-destructive"
              onClick={() => void u.detachFromUpstream()}
            >
              <Unlink className="h-3 w-3" />
              {t("upstream.detachBtn")}
            </Button>
          </div>

          {u.diffReport && (
            <div className="space-y-2 pt-1 border-t border-border/60" data-testid="upstream-diff-preview">
              <p className="sidra-text-2xs font-medium text-foreground">
                {u.diffReport.hasUpdates
                  ? translate("upstream.updateAvailable", locale, {
                      upstream: u.diffReport.upstreamVersion,
                      current: u.diffReport.currentVersion,
                      changes:
                        u.diffReport.summary.added +
                        u.diffReport.summary.updated +
                        u.diffReport.summary.conflicts,
                    })
                  : translate("upstream.upToDate", locale, {
                      version: u.diffReport.upstreamVersion,
                    })}
              </p>

              {selectableItems.length > 0 && (
                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {selectableItems.map((item) => {
                    const isLocalProtected = item.status === "local_only";
                    const checked = u.selectedSlugs.includes(item.slug);
                    return (
                      <label
                        key={item.slug}
                        data-upstream-diff-slug={item.slug}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background/80 px-2.5 py-1.5 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            disabled={isLocalProtected}
                            checked={checked}
                            data-upstream-select={item.slug}
                            onChange={() => u.toggleSlugSelection(item.slug)}
                            className="accent-primary shrink-0"
                          />
                          <span className="truncate font-medium">{item.title}</span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          {item.yamlChanges.length > 0 && (
                            <Badge variant="outline" className="sidra-text-2xs font-mono">
                              YAML:{item.yamlChanges.length}
                            </Badge>
                          )}
                          <Badge variant={STATUS_VARIANT[item.status]} className="sidra-text-2xs">
                            {t(`upstream.status.${item.status}` as const)}
                          </Badge>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                data-testid="upstream-policy-toggle"
                onClick={() =>
                  u.setConflictPolicy(
                    u.conflictPolicy === "keep_local_and_copy"
                      ? "three_way_merge"
                      : "keep_local_and_copy",
                  )
                }
                className="w-full text-left rounded-md border border-border/60 bg-background/60 px-2 py-1 sidra-text-2xs text-muted-foreground hover:text-foreground"
              >
                {u.conflictPolicy === "keep_local_and_copy"
                  ? t("upstream.policyCopyLabel")
                  : t("upstream.policyMergeLabel")}
              </button>

              <p className="sidra-text-2xs text-muted-foreground flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-emerald-500 shrink-0" />
                <span>{t("upstream.restorePointNote")}</span>
              </p>

              <Button
                type="button"
                size="sm"
                disabled={u.isApplying || u.selectedSlugs.length === 0}
                data-testid="upstream-apply-btn"
                className="w-full h-7 text-xs"
                onClick={() => void u.applySelectedUpdates()}
              >
                {translate("upstream.applyBtn", locale, {
                  count: u.selectedSlugs.length,
                })}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
