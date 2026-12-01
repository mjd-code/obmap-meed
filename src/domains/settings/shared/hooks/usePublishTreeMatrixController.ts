import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import {
  VaultPublishService,
  computeSubtreePublishPlan,
  isNodePrivateForPublish,
  type SubtreePublishPlan,
} from "@/domains/collaboration/shared/api/VaultPublishService";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type {
  PresentationLens,
  PublishVisibility,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { useNodeStore, useVaultStore } from "@/global/stores";
import type { Node } from "@/global/types/graph.types";
import { slugifyPublicSegment } from "@/global/utils/publicUrl";

export type MatrixFilter = "all" | "published" | "unpublished" | "private";

export interface PublishTreeRow {
  id: string;
  name: string;
  type: Node["type"];
  parentId: string | null;
  depth: number;
  hasChildren: boolean;
  isExpanded: boolean;
  folderName: string;
  effectiveVisibility: PublishVisibility;
  effectiveLens?: PresentationLens;
  isPrivate: boolean;
  isPublished: boolean;
}

export function usePublishTreeMatrixController() {
  const { user } = useAuth();
  const nodes = useNodeStore((s) => s.nodes);
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const configVaultId = useSidraConfigStore((s) => s.vaultId);
  const publishing = useSidraConfigStore((s) => s.config.publishing);
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const patchPublishing = useSidraConfigStore((s) => s.patchPublishing);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MatrixFilter>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [isPublishingFolder, setIsPublishingFolder] = useState(false);
  const [pendingFolderModal, setPendingFolderModal] = useState<{
    folderId: string;
    title: string;
    plan: SubtreePublishPlan;
  } | null>(null);

  const { byId, childrenByParent, orderedAllRows } = useMemo(() => {
    const map = new Map<string, Node>();
    const childrenMap = new Map<string | null, Node[]>();
    for (const node of nodes) {
      map.set(node.id, node);
      const pKey = node.parentId && node.parentId !== node.id ? node.parentId : null;
      const list = childrenMap.get(pKey) ?? [];
      list.push(node);
      childrenMap.set(pKey, list);
    }
    for (const list of childrenMap.values()) {
      list.sort((a, b) => {
        if (a.type === "folder" && b.type !== "folder") return -1;
        if (a.type !== "folder" && b.type === "folder") return 1;
        return a.name.localeCompare(b.name, "en");
      });
    }

    const flat: PublishTreeRow[] = [];
    const seen = new Set<string>();
    const buildRow = (node: Node, treeDepth: number): PublishTreeRow => {
      const override = publishing.node_overrides[node.id];
      const yamlPrivate = isNodePrivateForPublish(node);
      const effectiveVisibility = yamlPrivate
        ? "private"
        : (override?.visibility ?? publishing.visibility);
      const isPrivate = effectiveVisibility === "private";
      const isPublished =
        !isPrivate &&
        (effectiveVisibility === "public_listed" || effectiveVisibility === "public_unlisted");
      const folderName = (node.parentId ? map.get(node.parentId)?.name : undefined) ?? "Root";
      const childList = childrenMap.get(node.id) ?? [];
      return {
        id: node.id,
        name: node.name,
        type: node.type,
        parentId: node.parentId,
        depth: treeDepth,
        hasChildren: childList.length > 0,
        isExpanded: !collapsedIds.has(node.id),
        folderName,
        effectiveVisibility,
        effectiveLens: override?.lens,
        isPrivate,
        isPublished,
      };
    };

    const visit = (node: Node, treeDepth: number) => {
      if (seen.has(node.id)) return;
      seen.add(node.id);
      flat.push(buildRow(node, treeDepth));
      for (const child of childrenMap.get(node.id) ?? []) {
        visit(child, treeDepth + 1);
      }
    };

    for (const root of childrenMap.get(null) ?? []) {
      visit(root, 0);
    }
    for (const orphan of nodes) {
      if (!seen.has(orphan.id)) visit(orphan, orphan.depth ?? 0);
    }

    return { byId: map, childrenByParent: childrenMap, orderedAllRows: flat };
  }, [collapsedIds, nodes, publishing.node_overrides, publishing.visibility]);

  const noteRows = useMemo(
    () => orderedAllRows.filter((r) => r.type !== "folder"),
    [orderedAllRows],
  );

  const counts = useMemo(
    () => ({
      all: noteRows.length,
      published: noteRows.filter((r) => r.isPublished && !r.isPrivate).length,
      unpublished: noteRows.filter((r) => !r.isPublished && !r.isPrivate).length,
      private: noteRows.filter((r) => r.isPrivate).length,
    }),
    [noteRows],
  );

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hasSearch = q.length > 0 || filter !== "all";
    if (!hasSearch) {
      return orderedAllRows.filter((row) => {
        let p = row.parentId;
        const guard = new Set<string>();
        while (p && !guard.has(p)) {
          guard.add(p);
          if (collapsedIds.has(p)) return false;
          p = byId.get(p)?.parentId ?? null;
        }
        return true;
      });
    }

    const keepIds = new Set<string>();
    for (const row of orderedAllRows) {
      if (filter === "published" && (!row.isPublished || row.isPrivate)) continue;
      if (filter === "unpublished" && (row.isPublished || row.isPrivate)) continue;
      if (filter === "private" && !row.isPrivate) continue;
      if (q && !row.name.toLowerCase().includes(q) && !row.folderName.toLowerCase().includes(q)) {
        continue;
      }
      keepIds.add(row.id);
      let cursor = row.parentId;
      while (cursor && !keepIds.has(cursor)) {
        keepIds.add(cursor);
        cursor = byId.get(cursor)?.parentId ?? null;
      }
    }
    return orderedAllRows.filter((r) => keepIds.has(r.id));
  }, [byId, collapsedIds, filter, orderedAllRows, query]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => byId.has(id)));
  }, [byId]);

  const toggleExpand = (folderId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const updateOverride = (
    nodeId: string,
    visibility: PublishVisibility,
    lens?: PresentationLens,
  ) => {
    patchPublishing({
      node_overrides: {
        ...publishing.node_overrides,
        [nodeId]: lens ? { visibility, lens } : { visibility },
      },
    });
  };

  const applyBulkPublish = (targetIds: string[], publish: boolean) => {
    const nextOverrides = { ...publishing.node_overrides };
    let changed = 0;
    for (const id of targetIds) {
      const current = nextOverrides[id];
      const currentVis = current?.visibility ?? publishing.visibility;
      if (publish && currentVis === "private") continue;
      nextOverrides[id] = {
        ...(current?.lens ? { lens: current.lens } : {}),
        visibility: publish ? "public_listed" : "shared",
      };
      changed += 1;
    }
    patchPublishing({ node_overrides: nextOverrides });
    setSelectedIds([]);
    toast.success(`${changed} item(s) updated (${publish ? "public_listed" : "shared"}).`);
  };

  const requestPublishFolder = (folderId: string) => {
    const folder = byId.get(folderId);
    if (!folder) return;
    const plan = computeSubtreePublishPlan(nodes, { scope: "folder", rootLocalId: folderId });
    setPendingFolderModal({ folderId, title: folder.name, plan });
  };

  const confirmPublishFolder = async () => {
    if (!pendingFolderModal) return;
    setIsPublishingFolder(true);
    try {
      const { folderId, title, plan } = pendingFolderModal;
      const nextOverrides = { ...publishing.node_overrides };
      for (const n of plan.includedNodes) {
        nextOverrides[n.id] = {
          ...(nextOverrides[n.id]?.lens ? { lens: nextOverrides[n.id]?.lens } : {}),
          visibility: "public_listed",
        };
      }
      patchPublishing({ node_overrides: nextOverrides });

      const effectiveVaultId = currentVaultId || configVaultId || "local-default";
      const cloudId =
        getVaultManager().getVault(effectiveVaultId)?.cloudId ||
        (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
      if (user?.id && cloudId) {
        await VaultPublishService.publishWork({
          authorId: user.id,
          vaultId: cloudId,
          nodes,
          scope: "folder",
          rootLocalId: folderId,
          slug: slugifyPublicSegment(title) || "folder-work",
          title,
          publicFormat: publishing.default_lens,
          visibility: "public_listed",
          license: publishing.license,
          allowCitation: publishing.allow_citation,
          allowFork: publishing.allow_fork,
        });
      }
      setPendingFolderModal(null);
      toast.success(`Published folder "${title}" (${plan.fileCount} notes).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish folder.");
    } finally {
      setIsPublishingFolder(false);
    }
  };

  const unpublishFolder = async (folderId: string) => {
    const plan = computeSubtreePublishPlan(nodes, { scope: "folder", rootLocalId: folderId });
    applyBulkPublish(plan.includedNodes.map((n) => n.id), false);
    const effectiveVaultId = currentVaultId || configVaultId || "local-default";
    const cloudId =
      getVaultManager().getVault(effectiveVaultId)?.cloudId ||
      (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
    if (cloudId && /^[0-9a-f-]{36}$/i.test(folderId)) {
      await VaultPublishService.unpublishWork({
        vaultId: cloudId,
        scope: "folder",
        rootNoteId: folderId,
        fallbackNoteIds: plan.includedNodes.map((n) => n.id),
      }).catch(() => undefined);
    }
  };

  const handleRowKeyDown = (e: KeyboardEvent<HTMLElement>, index: number, row: PublishTreeRow) => {
    const focusAt = (idx: number) => {
      const el = document.querySelector<HTMLElement>(`[data-treegrid-row-index="${idx}"]`);
      el?.focus();
    };
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusAt(Math.min(visibleRows.length - 1, index + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusAt(Math.max(0, index - 1));
    } else if (e.key === "ArrowRight" && row.type === "folder" && !row.isExpanded) {
      e.preventDefault();
      toggleExpand(row.id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (row.type === "folder" && row.isExpanded) {
        toggleExpand(row.id);
      } else if (row.parentId) {
        const parentIdx = visibleRows.findIndex((r) => r.id === row.parentId);
        if (parentIdx >= 0) focusAt(parentIdx);
      }
    }
  };

  const visibleNoteIds = visibleRows.filter((r) => r.type !== "folder").map((r) => r.id);
  const allVisibleSelected =
    visibleNoteIds.length > 0 && visibleNoteIds.every((id) => selectedIds.includes(id));

  return {
    vaultName,
    publishing,
    query,
    setQuery,
    filter,
    setFilter,
    counts,
    noteRows,
    visibleRows,
    visibleNoteIds,
    selectedIds,
    setSelectedIds,
    allVisibleSelected,
    childrenByParent,
    isPublishingFolder,
    pendingFolderModal,
    setPendingFolderModal,
    toggleExpand,
    updateOverride,
    applyBulkPublish,
    requestPublishFolder,
    confirmPublishFolder,
    unpublishFolder,
    handleRowKeyDown,
  };
}
