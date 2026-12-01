import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { SocialWorksService } from "@/domains/community/shared/api/SocialWorksService";
import type { VcsStudioSnapshot } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import {
  detachVaultForkLineageSync,
  getVaultForkLineageSync,
  updateVaultForkLineageSync,
} from "@/domains/vault/shared/api/SidraAssetsDB";
import {
  applySelectiveUpstreamSync,
  computeUpstreamDiffPreview,
  extractUpstreamNotesFromPayload,
  type ForkUpstreamLineage,
  type UpstreamConflictPolicy,
  type UpstreamDiffReport,
  type UpstreamNoteSnapshot,
} from "@/domains/vcs/shared/utils/upstreamSyncEngine";
import { commitNodesAction } from "@/domains/workspace/shared/api/workspaceActions";
import { translate, useTranslation } from "@/global/i18n";
import { useNodeStore } from "@/global/stores";

export interface UseUpstreamSyncControllerProps {
  vaultId: string;
  authorHandle: string;
  createSnapshot: (
    label: string,
    changedNodesCount: number,
    authorHandle?: string,
  ) => Promise<VcsStudioSnapshot>;
}

export function useUpstreamSyncController({
  vaultId,
  authorHandle,
  createSnapshot,
}: UseUpstreamSyncControllerProps) {
  const { locale } = useTranslation();
  const nodes = useNodeStore((s) => s.nodes);
  const [lineage, setLineage] = useState<ForkUpstreamLineage | null>(() =>
    getVaultForkLineageSync(vaultId),
  );
  const [diffReport, setDiffReport] = useState<UpstreamDiffReport | null>(null);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [conflictPolicy, setConflictPolicy] =
    useState<UpstreamConflictPolicy>("keep_local_and_copy");
  const [isChecking, setIsChecking] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    setLineage(getVaultForkLineageSync(vaultId));
    setDiffReport(null);
    setSelectedSlugs([]);
  }, [vaultId]);

  const checkUpstreamUpdates = useCallback(
    async (overrideUpstream?: { versionNumber: number; notes: UpstreamNoteSnapshot[] }) => {
      const currentLineage = getVaultForkLineageSync(vaultId);
      setLineage(currentLineage);
      if (!currentLineage || currentLineage.detachedAt) return null;

      setIsChecking(true);
      try {
        let upstreamVersion = overrideUpstream?.versionNumber ?? currentLineage.upstreamVersionNumber;
        let upstreamNotes = overrideUpstream?.notes ?? null;

        if (!upstreamNotes) {
          const latestWork = await SocialWorksService.fetchLatestPublishedWorkForUpstream({
            sourceWorkId: currentLineage.sourceWorkId,
            sourceVaultId: currentLineage.sourceVaultId,
            sourceSlug: currentLineage.sourceSlug,
          });
          if (latestWork) {
            upstreamVersion = Math.max(upstreamVersion, latestWork.version_number);
            const payload =
              latestWork.snapshot_payload && typeof latestWork.snapshot_payload === "object"
                ? (latestWork.snapshot_payload as Record<string, unknown>)
                : null;
            upstreamNotes = extractUpstreamNotesFromPayload(
              payload,
              latestWork.title,
              latestWork.slug,
            );
          } else {
            upstreamNotes = currentLineage.baseNotes;
          }
        }

        const report = computeUpstreamDiffPreview({
          localNodes: useNodeStore.getState().nodes,
          baseNotes: currentLineage.baseNotes,
          upstreamNotes,
          currentVersion: currentLineage.upstreamVersionNumber,
          upstreamVersion,
        });
        setDiffReport(report);

        // Pre-select safe non-conflicting upstream changes; conflicts require explicit review opt-in
        const safeSelectable = report.items
          .filter(
            (item) =>
              item.status === "upstream_added" || item.status === "upstream_updated",
          )
          .map((item) => item.slug);
        setSelectedSlugs(safeSelectable);
        return report;
      } finally {
        setIsChecking(false);
      }
    },
    [vaultId],
  );

  const toggleSlugSelection = useCallback((slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  }, []);

  const applySelectedUpdates = useCallback(async () => {
    if (!lineage || !diffReport || lineage.detachedAt) return null;
    if (selectedSlugs.length === 0) {
      toast.info(translate("upstream.noDiffSelectable", locale));
      return null;
    }

    setIsApplying(true);
    try {
      const currentNodes = useNodeStore.getState().nodes;
      // Mandatory Restore Point BEFORE applying any upstream diff (`ADR-0032`)
      await createSnapshot(
        `restore-before-upstream-v${diffReport.upstreamVersion}`,
        currentNodes.length,
        authorHandle,
      );

      const syncResult = applySelectiveUpstreamSync({
        localNodes: currentNodes,
        diffReport,
        selectedSlugs,
        conflictPolicy,
      });

      useNodeStore.getState().setNodes(syncResult.nextNodes);
      void commitNodesAction(syncResult.nextNodes, false);

      const baseBySlug = new Map(lineage.baseNotes.map((b) => [b.slug, b]));
      for (const updated of syncResult.updatedBaseNotes) {
        baseBySlug.set(updated.slug, updated);
      }
      const nextLineage = updateVaultForkLineageSync(vaultId, {
        upstreamVersionNumber: diffReport.upstreamVersion,
        baseNotes: Array.from(baseBySlug.values()),
        lastSyncedAt: new Date().toISOString(),
      });
      if (nextLineage) setLineage(nextLineage);

      if (lineage.sourceWorkId) {
        void SocialWorksService.updateVaultForkUpstreamVersion(
          vaultId,
          diffReport.upstreamVersion,
        ).catch(() => undefined);
      }

      toast.success(
        translate("upstream.appliedToast", locale, {
          count: syncResult.appliedSlugs.length,
        }),
      );
      setDiffReport(null);
      setSelectedSlugs([]);
      return syncResult;
    } finally {
      setIsApplying(false);
    }
  }, [authorHandle, conflictPolicy, createSnapshot, diffReport, lineage, locale, selectedSlugs, vaultId]);

  const detachFromUpstream = useCallback(async () => {
    if (!lineage) return null;
    const updated = detachVaultForkLineageSync(vaultId);
    setLineage(updated);
    setDiffReport(null);
    setSelectedSlugs([]);
    if (lineage.sourceWorkId) {
      await SocialWorksService.detachVaultFork(vaultId).catch(() => undefined);
    }
    toast.success(translate("upstream.detachedToast", locale));
    return updated;
  }, [lineage, locale, vaultId]);

  return {
    lineage,
    diffReport,
    selectedSlugs,
    conflictPolicy,
    setConflictPolicy,
    isChecking,
    isApplying,
    nodesCount: nodes.length,
    checkUpstreamUpdates,
    toggleSlugSelection,
    applySelectedUpdates,
    detachFromUpstream,
  };
}
