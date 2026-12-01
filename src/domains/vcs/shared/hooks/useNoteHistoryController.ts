import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { VcsCloudService } from "@/domains/vcs/shared/api/VcsCloudService";
import { VcsMicroRevisionService } from "@/domains/vcs/shared/api/VcsMicroRevisionService";
import { summarizeNoteDiff } from "@/domains/vcs/shared/utils/notionDiffEngine";
import type { VcsAuthorType, VcsDiffStats } from "@/domains/vcs/shared/utils/vcs.types";
import { updateNodeAction } from "@/domains/workspace/shared/api/workspaceActions";
import { useWorkspaceStore } from "@/global/stores/workspaceStoreFacade";
import { useNodeStore, useUIStore, useVaultStore } from "@/global/stores";

export interface UnifiedNoteRevisionItem {
  id: string;
  nodeId: string;
  timestamp: number;
  content: string;
  authorLabel: string;
  authorType: VcsAuthorType;
  label?: string;
  changeSummary: string;
  diffStats?: VcsDiffStats;
  source: "local" | "cloud" | "snapshot";
}

export interface DayGroupedRevisions {
  dayKey: string;
  dayLabel: string;
  items: UnifiedNoteRevisionItem[];
}

function formatDayBucket(ts: number): { key: string; label: string } {
  const d = new Date(ts);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / (24 * 60 * 60 * 1000));

  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (diffDays === 0) return { key, label: "Today" };
  if (diffDays === 1) return { key, label: "Yesterday" };
  return {
    key,
    label: d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
  };
}

/**
 * Headless controller for Notion-style Page History (`This Note` scope):
 * merges local IndexedDB revisions, cloud `public.note_revisions`, and vault checkpoints,
 * drives inline center-canvas Visual Diff previews, and executes Safe Restore with auto-backup.
 */
export function useNoteHistoryController() {
  const { user, profile } = useAuth();
  const nodes = useNodeStore((s) => s.nodes);
  const selectedNode = useNodeStore((s) => s.selectedNode);
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const configVaultId = useSidraConfigStore((s) => s.vaultId);
  const ownerHandleConfig = useSidraConfigStore((s) => s.config.access.owner_handle);
  const snapshots = useWorkspaceVcsStudioStore((s) => s.snapshots);
  const activeHistoryPreview = useUIStore((s) => s.activeHistoryPreview);
  const openHistoryPreview = useUIStore((s) => s.openHistoryPreview);
  const clearHistoryPreview = useUIStore((s) => s.clearHistoryPreview);

  const activeLeafNodeId = useWorkspaceStore((s) => {
    const leaf = s.getActiveLeaf();
    return leaf?.view.type === "markdown" ? leaf.view.nodeId ?? null : null;
  });

  const activeNode = useMemo(() => {
    if (activeLeafNodeId) {
      const found = nodes.find((n) => n.id === activeLeafNodeId);
      if (found) return found;
    }
    if (selectedNode && selectedNode.type === "file") return selectedNode;
    return nodes.find((n) => n.type === "file") ?? null;
  }, [activeLeafNodeId, nodes, selectedNode]);

  const effectiveVaultId = currentVaultId || configVaultId || "local-default";
  const authorLabel =
    profile?.display_name ||
    (profile?.username ? `@${profile.username}` : ownerHandleConfig || "You");

  const [revisions, setRevisions] = useState<UnifiedNoteRevisionItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingCheckpoint, setIsSavingCheckpoint] = useState(false);

  const loadRevisions = useCallback(async () => {
    if (!activeNode) {
      setRevisions([]);
      return;
    }
    setIsLoading(true);
    try {
      const localList = await VcsMicroRevisionService.getNoteRevisions(
        effectiveVaultId,
        activeNode.id,
      );
      const localItems: UnifiedNoteRevisionItem[] = localList.map((r) => ({
        id: r.id,
        nodeId: r.noteId,
        timestamp: r.timestamp,
        content: r.content,
        authorLabel: r.authorName || authorLabel,
        authorType: r.authorType || "user",
        label: r.isRestoreBackup
          ? "Backup"
          : r.isExplicit
            ? r.summary?.split(" · ")[0] || "Checkpoint"
            : undefined,
        changeSummary: r.summary || "Edited note",
        diffStats: r.diffStats,
        source: "local",
      }));

      // Include cloud `note_revisions` when vault is synced to cloud
      const cloudVaultId =
        getVaultManager().getVault(effectiveVaultId)?.cloudId ??
        (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);

      let cloudItems: UnifiedNoteRevisionItem[] = [];
      if (user?.id && cloudVaultId) {
        const remote = await VcsCloudService.listNoteRevisions(
          cloudVaultId,
          activeNode.id,
          40,
        );
        cloudItems = remote.map((r) => ({
          id: `cloud-${r.id}`,
          nodeId: activeNode.id,
          timestamp: Date.parse(r.createdAt) || Date.now(),
          content: r.content,
          authorLabel: r.authorLabel || "Collaborator",
          authorType: r.authorType || "user",
          label: r.isRestoreBackup ? "Backup before restore" : undefined,
          changeSummary: r.summary || "Cloud revision",
          diffStats: r.diffStats,
          source: "cloud",
        }));
      }

      // Include vault checkpoints that captured this node
      const snapshotItems: UnifiedNoteRevisionItem[] = [];
      for (const snap of snapshots) {
        const snapNode = snap.nodesSnapshot?.find((n) => n.id === activeNode.id);
        if (!snapNode) continue;
        const parsedTs = Date.parse(snap.timestamp);
        snapshotItems.push({
          id: `snap-${snap.id}-${activeNode.id}`,
          nodeId: activeNode.id,
          timestamp: Number.isFinite(parsedTs) ? parsedTs : Date.now() - 60_000,
          content: snapNode.content,
          authorLabel: snap.author || authorLabel,
          authorType: "user",
          label: snap.label,
          changeSummary: snap.summary || "Vault checkpoint",
          source: "snapshot",
        });
      }

      const merged = [...localItems, ...cloudItems, ...snapshotItems].sort(
        (a, b) => b.timestamp - a.timestamp,
      );

      // Deduplicate identical consecutive content within 15 seconds across local+cloud
      const deduped: UnifiedNoteRevisionItem[] = [];
      for (const item of merged) {
        const duplicate = deduped.find(
          (existing) =>
            existing.content === item.content &&
            Math.abs(existing.timestamp - item.timestamp) < 15_000 &&
            existing.label === item.label,
        );
        if (!duplicate) deduped.push(item);
      }
      setRevisions(deduped);
    } finally {
      setIsLoading(false);
    }
  }, [activeNode, authorLabel, effectiveVaultId, snapshots, user?.id]);

  useEffect(() => {
    void loadRevisions();
  }, [loadRevisions]);

  useEffect(() => {
    if (!activeNode) return;
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ nodeId?: string }>).detail;
      if (!detail?.nodeId || detail.nodeId === activeNode.id) {
        void loadRevisions();
      }
    };
    window.addEventListener("sidra-note-history-updated", onUpdated);
    return () => window.removeEventListener("sidra-note-history-updated", onUpdated);
  }, [activeNode, loadRevisions]);

  const groupedByDay: DayGroupedRevisions[] = useMemo(() => {
    const groups = new Map<string, DayGroupedRevisions>();
    for (const item of revisions) {
      const bucket = formatDayBucket(item.timestamp);
      const existing = groups.get(bucket.key);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(bucket.key, {
          dayKey: bucket.key,
          dayLabel: bucket.label,
          items: [item],
        });
      }
    }
    return Array.from(groups.values());
  }, [revisions]);

  const selectRevisionForPreview = useCallback(
    (rev: UnifiedNoteRevisionItem) => {
      if (!activeNode) return;
      openHistoryPreview({
        revisionId: rev.id,
        nodeId: activeNode.id,
        nodeName: activeNode.name,
        timestamp: rev.timestamp,
        authorLabel: rev.authorLabel,
        authorType: rev.authorType,
        label: rev.label,
        changeSummary: rev.changeSummary,
        contentBefore: rev.content,
        contentCurrent: activeNode.content,
        source: rev.source,
      });
    },
    [activeNode, openHistoryPreview],
  );

  const saveManualCheckpoint = useCallback(
    async (label?: string) => {
      if (!activeNode) return;
      setIsSavingCheckpoint(true);
      try {
        const latestContent = revisions[0]?.content ?? "";
        const { summary, diffStats } = summarizeNoteDiff(latestContent, activeNode.content);
        const cleanLabel = label?.trim() || "Saved checkpoint";

        await VcsMicroRevisionService.saveGroupedRevision({
          vaultId: effectiveVaultId,
          branchId: "main",
          noteId: activeNode.id,
          path: activeNode.name,
          title: activeNode.name,
          content: activeNode.content,
          authorType: "user",
          authorName: authorLabel,
          summary: cleanLabel === "Saved checkpoint" ? summary : `${cleanLabel} · ${summary}`,
          diffStats,
          isExplicit: true,
        });

        const cloudVaultId =
          getVaultManager().getVault(effectiveVaultId)?.cloudId ??
          (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
        if (user?.id && cloudVaultId) {
          void VcsCloudService.pushNoteRevision({
            vaultId: cloudVaultId,
            localNodeId: activeNode.id,
            title: activeNode.name,
            content: activeNode.content,
            authorId: user.id,
            authorType: "user",
            authorLabel,
            summary: cleanLabel === "Saved checkpoint" ? summary : `${cleanLabel} · ${summary}`,
            diffStats,
          });
        }

        toast.success(`Checkpoint "${cleanLabel}" saved.`);
        await loadRevisions();
      } finally {
        setIsSavingCheckpoint(false);
      }
    },
    [activeNode, authorLabel, effectiveVaultId, loadRevisions, revisions, user?.id],
  );

  const executeSafeRestore = useCallback(
    async (target: { contentBefore: string; label?: string; timestamp: number }) => {
      if (!activeNode) return false;
      const { summary, diffStats } = summarizeNoteDiff(
        activeNode.content,
        target.contentBefore,
      );

      // 1. Always save a safety backup of the current draft first!
      await VcsMicroRevisionService.saveGroupedRevision({
        vaultId: effectiveVaultId,
        branchId: "main",
        noteId: activeNode.id,
        path: activeNode.name,
        title: activeNode.name,
        content: activeNode.content,
        authorType: "system",
        authorName: "System Safety Backup",
        summary: `Backup before restore (${summary})`,
        diffStats,
        isRestoreBackup: true,
      });

      // 2. Restore the selected historical content onto the note
      await updateNodeAction(
        {
          ...activeNode,
          content: target.contentBefore,
        },
        Boolean(user?.id),
      );

      clearHistoryPreview();
      toast.success("Version restored. A safety backup of your previous draft was saved.");
      await loadRevisions();
      return true;
    },
    [activeNode, clearHistoryPreview, effectiveVaultId, loadRevisions, user?.id],
  );

  return {
    activeNode,
    revisions,
    groupedByDay,
    isLoading,
    isSavingCheckpoint,
    activeHistoryPreview,
    loadRevisions,
    selectRevisionForPreview,
    clearHistoryPreview,
    saveManualCheckpoint,
    executeSafeRestore,
  };
}
