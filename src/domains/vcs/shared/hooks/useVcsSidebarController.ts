import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useVaultStore } from "@/domains/vault/shared/stores/useVaultStore";
import { useVaultPermission } from "@/domains/auth/shared/hooks/useVaultPermission";
import { useVcsStore } from "@/domains/vcs/shared/stores/useVcsStore";
import { VcsCloudService } from "@/domains/vcs/shared/api/VcsCloudService";
import { VcsBranchStashService } from "@/domains/vcs/shared/api/VcsBranchStashService";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import {
  useWorkspaceVcsStudioStore,
  type VcsStudioMergeRequest,
} from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { computeRealNodeDiff } from "@/domains/vcs/shared/utils/vcsLiveDiff";
import { supabase } from "@/global/api/supabaseClient";
import { useNodeStore } from "@/global/stores";
import type { VcsCommit } from "@/domains/vcs/shared/utils/vcs.types";

export interface ProposalReviewState {
  proposal: VcsStudioMergeRequest;
  originalContent: string;
  modifiedContent: string;
  yamlChanges: Array<{ key: string; before: string; after: string }>;
}

/**
 * Headless controller for VcsSidebarPanel: Timeline, live Change Proposals (KMR)
 * with DiffViewer review & approve/merge, and Branches with Auto-Stash.
 */
export function useVcsSidebarController() {
  const { user, profile } = useAuth();
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const configVaultId = useSidraConfigStore((s) => s.vaultId);
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const ownerHandleConfig = useSidraConfigStore((s) => s.config.access.owner_handle);
  const permissions = useVaultPermission();
  const canManage =
    !user ||
    permissions.role === "owner" ||
    permissions.role === "superadmin" ||
    permissions.role === "admin";

  const { branches, activeBranchId, activeBranchName, loadBranches } = useVcsStore();
  const nodes = useNodeStore((s) => s.nodes);
  const selectedNode = useNodeStore((s) => s.selectedNode);

  const snapshots = useWorkspaceVcsStudioStore((s) => s.snapshots);
  const latestSnapshotNodes = useWorkspaceVcsStudioStore((s) => s.latestSnapshotNodes);
  const mergeRequests = useWorkspaceVcsStudioStore((s) => s.mergeRequests);
  const hydrateForVault = useWorkspaceVcsStudioStore((s) => s.hydrateForVault);
  const createSnapshot = useWorkspaceVcsStudioStore((s) => s.createSnapshot);
  const rollbackSnapshot = useWorkspaceVcsStudioStore((s) => s.rollbackSnapshot);
  const mergeKmr = useWorkspaceVcsStudioStore((s) => s.mergeKmr);

  const effectiveVaultId = currentVaultId || configVaultId || null;
  const ownerHandle = profile?.username ? `@${profile.username}` : ownerHandleConfig;

  const [activeTab, setActiveTab] = useState<"history" | "merges" | "branches">("history");
  const [commits, setCommits] = useState<VcsCommit[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [reviewingProposal, setReviewingProposal] = useState<ProposalReviewState | null>(null);

  const userId = user?.id;

  useEffect(() => {
    if (!effectiveVaultId) return;
    const cloudVaultId =
      getVaultManager().getVault(effectiveVaultId)?.cloudId ??
      (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
    void hydrateForVault(effectiveVaultId, { cloudVaultId, isAuthenticated: Boolean(userId) });
    if (userId) {
      loadBranches(effectiveVaultId, userId);
    }
  }, [effectiveVaultId, hydrateForVault, loadBranches, userId]);

  useEffect(() => {
    if (!currentVaultId || !activeBranchId || !userId || activeTab !== "history") return;
    let cancelled = false;
    setIsLoading(true);
    void VcsCloudService.listCommitHistory({
      vaultId: currentVaultId,
      branchId: activeBranchId,
      limit: 40,
    })
      .then((list) => {
        if (!cancelled) setCommits(list);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, currentVaultId, activeBranchId, userId]);

  const targetDiffNode = useMemo(
    () => selectedNode ?? nodes.find((n) => n.type === "file") ?? nodes[0] ?? null,
    [nodes, selectedNode],
  );
  const liveDiff = useMemo(
    () => computeRealNodeDiff(targetDiffNode, latestSnapshotNodes),
    [latestSnapshotNodes, targetDiffNode],
  );

  const openProposalReview = (proposal: VcsStudioMergeRequest) => {
    setReviewingProposal({
      proposal,
      originalContent: liveDiff.markdownBefore || "",
      modifiedContent:
        liveDiff.markdownAfter ||
        `# ${proposal.title}\n\nBranch: ${proposal.sourceBranch}\nSummary: ${proposal.diffSummary}`,
      yamlChanges: liveDiff.yamlChanges,
    });
  };

  const handleApproveProposal = async (kmrId: string) => {
    mergeKmr(kmrId);
    if (reviewingProposal?.proposal.id === kmrId) {
      setReviewingProposal(null);
    }
    if (userId && /^[0-9a-f-]{36}$/i.test(kmrId)) {
      try {
        await supabase
          .from("vcs_merge_requests")
          .update({ status: "merged", updated_at: new Date().toISOString() })
          .eq("id", kmrId);
      } catch {
        // Local state already merged cleanly
      }
    }
  };

  const handleRevertCommit = async (commitId: string) => {
    if (!currentVaultId || !activeBranchId || !user) return;
    try {
      await createSnapshot(
        `safety-before-revert-${commitId.slice(0, 6)}`,
        Math.max(1, nodes.length),
        ownerHandle,
      );
      await VcsCloudService.revertCommit({
        targetCommitId: commitId,
        vaultId: currentVaultId,
        branchId: activeBranchId,
        authorId: user.id,
      });

      toast.success("Safe checkpoint saved & commit reverted cleanly.");
      const updated = await VcsCloudService.listCommitHistory({
        vaultId: currentVaultId,
        branchId: activeBranchId,
        limit: 40,
      });
      setCommits(updated);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to revert commit";
      toast.error(message);
    }
  };

  const handleSafeRestoreSnapshot = async (snapshotId: string) => {
    await createSnapshot(
      `safety-before-restore-${Date.now().toString().slice(-4)}`,
      Math.max(1, nodes.length),
      ownerHandle,
    );
    await rollbackSnapshot(snapshotId);
  };

  const handleExportAuditTrail = () => {
    const payload = commits.length > 0 ? commits : snapshots;
    if (payload.length === 0) {
      toast.info("No checkpoints or commit history to export yet.");
      return;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sidra-versions-audit-${activeBranchName}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Version audit trail exported as JSON.");
  };

  const handleSwitchBranch = async (branchId: string, branchName: string) => {
    if (branchId === activeBranchId) return;
    if (!effectiveVaultId) {
      useVcsStore.getState().setActiveBranch(branchId, branchName);
      return;
    }
    try {
      const { updateNode } = useNodeStore.getState();
      const dirtyNodes = nodes
        .filter((n) => n.type === "file" && n.content)
        .map((n) => ({
          noteId: n.id,
          path: `${n.name}.md`,
          title: n.name,
          content: n.content,
        }));

      if (activeBranchId && dirtyNodes.length > 0) {
        await VcsBranchStashService.stashBranchChanges({
          vaultId: effectiveVaultId,
          branchId: activeBranchId,
          stashedAt: Date.now(),
          items: dirtyNodes,
        });
      }

      useVcsStore.getState().setActiveBranch(branchId, branchName);

      const restoredStash = await VcsBranchStashService.popBranchStash(effectiveVaultId, branchId);
      if (restoredStash && restoredStash.items.length > 0) {
        restoredStash.items.forEach((item) => {
          const currentNode = useNodeStore.getState().getNode(item.noteId);
          if (!currentNode) return;
          updateNode({
            ...currentNode,
            content: item.content,
            ...(item.title ? { name: item.title } : {}),
          });
        });
        toast.info(
          `Switched to "${branchName}". Restored ${restoredStash.items.length} auto-stashed edit(s).`,
        );
      } else {
        toast.success(`Switched to branch "${branchName}".`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to switch branch");
    }
  };

  return {
    user,
    currentVaultId,
    effectiveVaultId,
    vaultName,
    ownerHandle,
    canManage,
    branches,
    activeBranchId,
    activeBranchName,
    activeTab,
    setActiveTab,
    commits,
    snapshots,
    mergeRequests,
    openProposalCount: mergeRequests.filter((m) => m.status === "open").length,
    isLoading,
    isBranchModalOpen,
    setIsBranchModalOpen,
    isMergeModalOpen,
    setIsMergeModalOpen,
    reviewingProposal,
    setReviewingProposal,
    openProposalReview,
    handleApproveProposal,
    handleRevertCommit,
    handleSafeRestoreSnapshot,
    createSnapshot,
    handleExportAuditTrail,
    handleSwitchBranch,
  };
}
