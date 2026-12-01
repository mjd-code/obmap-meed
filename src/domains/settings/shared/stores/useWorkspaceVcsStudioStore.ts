import { create } from "zustand";
import { toast } from "sonner";
import { useNodeStore, useVaultStore, type Node } from "@/global/stores";
import { supabase } from "@/global/api/supabaseClient";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { VaultMemberService } from "@/domains/vault/shared/api/VaultMemberService";
import type { VaultMemberRole } from "@/types/collaboration";
import { VcsCloudService } from "@/domains/vcs/shared/api/VcsCloudService";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type { CollaboratorRole } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { VcsDiffEngine, type MergeResult } from "@/domains/vcs/shared/utils/vcsDiffEngine";

export interface VaultAccessGrant {
  id: string;
  userId?: string;
  vaultId?: string;
  handle: string;
  role: CollaboratorRole;
  scope: "vault" | "node";
  targetLabel: string;
  crud: string;
  timeWindow: string;
  grantedAt: string;
  source?: "cloud" | "local";
}

export interface VcsStudioSnapshot {
  id: string;
  label: string;
  timestamp: string;
  author: string;
  summary: string;
  changedNodesCount: number;
  nodesSnapshot?: Node[];
}

export interface VcsStudioMergeRequest {
  id: string;
  title: string;
  authorHandle: string;
  sourceBranch: string;
  targetVault: string;
  status: "open" | "merged";
  diffSummary: string;
  updatedAt: string;
}

export interface VcsStudioDiffSample {
  id: string;
  nodeTitle: string;
  markdownBase: string;
  markdownBefore: string;
  markdownAfter: string;
  yamlChanges: Array<{ key: string; before: string; after: string }>;
  structureDelta: string;
}

interface PersistedVaultVcsLedger {
  snapshotLabels: Array<{
    id: string;
    label: string;
    timestamp: string;
    author: string;
    summary: string;
    changedNodesCount: number;
  }>;
  mergeRequests: VcsStudioMergeRequest[];
  accessGrants: VaultAccessGrant[];
}

const VCS_STORAGE_PREFIX = "sidra-vcs-vault:";

const ROLE_CRUD_DEFAULT: Record<CollaboratorRole, string> = {
  viewer: "Read",
  guest: "Scoped Read-Only",
  commenter: "Read + Comment",
  contributor: "Read + Comment + KMR",
  editor: "Create + Read + Update + Publish",
  admin: "Full CRUD + Manage Access",
  student: "Read + Student Sub-Node",
  teacher: "Create + Read + Review KMR",
  institution_admin: "Full Vault & Policy Governance",
};

const EMPTY_DIFF_SAMPLE: VcsStudioDiffSample = {
  id: "diff-live",
  nodeTitle: "Belum ada catatan aktif",
  markdownBase: "",
  markdownBefore: "",
  markdownAfter: "",
  yamlChanges: [],
  structureDelta: "Buat snapshot pertama untuk mulai membandingkan riwayat perubahan.",
};

function readVaultLedger(vaultId: string): PersistedVaultVcsLedger {
  const empty: PersistedVaultVcsLedger = {
    snapshotLabels: [],
    mergeRequests: [],
    accessGrants: [],
  };
  if (typeof window === "undefined" || !vaultId) return empty;
  try {
    const raw = window.localStorage.getItem(`${VCS_STORAGE_PREFIX}${vaultId}`);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedVaultVcsLedger>;
    return {
      snapshotLabels: Array.isArray(parsed.snapshotLabels) ? parsed.snapshotLabels : [],
      mergeRequests: Array.isArray(parsed.mergeRequests) ? parsed.mergeRequests : [],
      accessGrants: Array.isArray(parsed.accessGrants) ? parsed.accessGrants : [],
    };
  } catch {
    return empty;
  }
}

function writeVaultLedger(vaultId: string, ledger: PersistedVaultVcsLedger): void {
  if (typeof window === "undefined" || !vaultId) return;
  try {
    window.localStorage.setItem(`${VCS_STORAGE_PREFIX}${vaultId}`, JSON.stringify(ledger));
  } catch {
    // Ignore storage quota / restricted storage environments.
  }
}

function formatSnapshotTimestamp(ms: number): string {
  try {
    return new Date(ms).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Tercatat";
  }
}

function resolveCurrentVaultKey(): string {
  return (
    useVaultStore.getState().currentVaultId ||
    useSidraConfigStore.getState().vaultId ||
    "local-default"
  );
}

interface WorkspaceVcsStudioState {
  hydratedVaultId: string | null;
  snapshots: VcsStudioSnapshot[];
  latestSnapshotNodes: Node[];
  mergeRequests: VcsStudioMergeRequest[];
  accessGrants: VaultAccessGrant[];
  diffSample: VcsStudioDiffSample;
  diffMergePreview: MergeResult;
  activeRestoredSnapshotId: string | null;
  hydrateForVault: (
    vaultId: string,
    options?: { cloudVaultId?: string | null; isAuthenticated?: boolean },
  ) => Promise<void>;
  createSnapshot: (
    label: string,
    changedNodesCount: number,
    authorHandle?: string,
  ) => Promise<VcsStudioSnapshot>;
  rollbackSnapshot: (snapshotId: string) => Promise<boolean>;
  submitMergeRequest: (input: {
    title: string;
    authorHandle?: string;
    sourceBranch?: string;
    targetVault?: string;
    diffSummary?: string;
  }) => VcsStudioMergeRequest;
  mergeKmr: (kmrId: string) => void;
  grantAccess: (input: {
    handle: string;
    role: CollaboratorRole;
    scope: "vault" | "node";
    targetLabel: string;
    crud?: string;
    timeWindow?: string;
  }) => VaultAccessGrant | null;
  updateAccessGrantRole: (grantId: string, role: CollaboratorRole) => void;
  revokeAccess: (grantId: string) => void;
  resetVcsStudio: () => void;
}

export const useWorkspaceVcsStudioStore = create<WorkspaceVcsStudioState>((set, get) => ({
  hydratedVaultId: null,
  snapshots: [],
  latestSnapshotNodes: [],
  mergeRequests: [],
  accessGrants: [],
  diffSample: { ...EMPTY_DIFF_SAMPLE },
  diffMergePreview: VcsDiffEngine.threeWayMerge("", "", ""),
  activeRestoredSnapshotId: null,

  hydrateForVault: async (vaultId, options) => {
    const cleanVaultId = vaultId || "local-default";
    const ledger = readVaultLedger(cleanVaultId);
    const ownerHandle =
      useSidraConfigStore.getState().config.access.owner_handle || "@sidra.owner";

    // 1. Muat backup riil dari VaultManager (IndexedDB)
    let managerSnapshots: VcsStudioSnapshot[] = [];
    let latestNodes: Node[] = [];
    try {
      const manager = getVaultManager();
      const backups = await manager.getBackups(cleanVaultId);
      const sorted = [...backups].sort((a, b) => b.timestamp - a.timestamp);
      const labelById = new Map(ledger.snapshotLabels.map((s) => [s.id, s]));

      managerSnapshots = sorted.map((b) => {
        const meta = labelById.get(b.id);
        return {
          id: b.id,
          label: meta?.label || `backup-${formatSnapshotTimestamp(b.timestamp)}`,
          timestamp: formatSnapshotTimestamp(b.timestamp),
          author: meta?.author || ownerHandle,
          summary: meta?.summary || b.description || `Backup vault (${b.nodes.length} node)`,
          changedNodesCount: b.nodes.length,
          nodesSnapshot: b.nodes as unknown as Node[],
        };
      });

      if (sorted[0]?.nodes) {
        latestNodes = sorted[0].nodes as unknown as Node[];
      }
    } catch {
      // Tetap lanjutkan bila VaultManager belum terpasang (mis. mode tes terisolasi)
    }

    // Gabungkan snapshot label lokal yang belum berpasangan dengan backup id
    const seenSnapIds = new Set(managerSnapshots.map((s) => s.id));
    const orphanLocalSnapshots: VcsStudioSnapshot[] = ledger.snapshotLabels
      .filter((s) => !seenSnapIds.has(s.id))
      .map((s) => ({ ...s }));
    const combinedSnapshots = [...orphanLocalSnapshots, ...managerSnapshots];

    // 2. Muat anggota & KMR riil dari Supabase bila vault cloud & user login
    let cloudGrants: VaultAccessGrant[] = [];
    const cloudId = options?.cloudVaultId || (/^[0-9a-f-]{36}$/i.test(cleanVaultId) ? cleanVaultId : null);
    if (options?.isAuthenticated && cloudId) {
      try {
        const members = await VaultMemberService.getVaultMembers(cloudId);
        cloudGrants = members
          .filter((m) => !m.id.startsWith("owner-"))
          .map((m) => ({
            id: m.id,
            userId: m.user_id,
            vaultId: cloudId,
            handle: m.display_name || m.email || m.user_id,
            role: (m.role as CollaboratorRole) || "viewer",
            scope: "vault" as const,
            targetLabel: "Seluruh Vault",
            crud: ROLE_CRUD_DEFAULT[(m.role as CollaboratorRole) || "viewer"] || "Read",
            timeWindow: "permanent",
            grantedAt: formatSnapshotTimestamp(Date.parse(m.created_at) || Date.now()),
            source: "cloud" as const,
          }));
      } catch {
        cloudGrants = [];
      }

      try {
        const { data: mrRows } = await supabase
          .from("vcs_merge_requests")
          .select("id, title, description, status, updated_at")
          .eq("vault_id", cloudId)
          .order("updated_at", { ascending: false })
          .limit(20);
        if (Array.isArray(mrRows) && mrRows.length > 0) {
          const existingIds = new Set(ledger.mergeRequests.map((m) => m.id));
          for (const row of mrRows) {
            if (!existingIds.has(row.id)) {
              ledger.mergeRequests.push({
                id: row.id,
                title: row.title,
                authorHandle: ownerHandle,
                sourceBranch: "cloud/branch",
                targetVault: useSidraConfigStore.getState().vaultName,
                status: row.status === "merged" ? "merged" : "open",
                diffSummary: row.description || "Cloud Merge Request",
                updatedAt: formatSnapshotTimestamp(Date.parse(row.updated_at) || Date.now()),
              });
            }
          }
        }
      } catch {
        // Offline / tabel belum disinkronkan
      }
    }

    const latestLedger = readVaultLedger(cleanVaultId);
    const sameVaultInFlight = get().hydratedVaultId === cleanVaultId;
    const inFlightSnaps = sameVaultInFlight ? get().snapshots : [];
    const seenFinalSnapIds = new Set<string>();
    const finalSnapshots: VcsStudioSnapshot[] = [];
    for (const s of [...inFlightSnaps, ...latestLedger.snapshotLabels, ...combinedSnapshots]) {
      if (!seenFinalSnapIds.has(s.id)) {
        seenFinalSnapIds.add(s.id);
        finalSnapshots.push({ ...s });
      }
    }

    const finalMergeRequests = [...latestLedger.mergeRequests];
    if (sameVaultInFlight) {
      for (const m of get().mergeRequests) {
        if (!finalMergeRequests.some((x) => x.id === m.id)) {
          finalMergeRequests.unshift(m);
        }
      }
    }
    const mergedGrants = [
      ...cloudGrants,
      ...latestLedger.accessGrants.filter((g) => !cloudGrants.some((c) => c.id === g.id)),
    ];

    set({
      hydratedVaultId: cleanVaultId,
      snapshots: finalSnapshots,
      latestSnapshotNodes:
        latestNodes.length > 0
          ? latestNodes
          : sameVaultInFlight
            ? get().latestSnapshotNodes
            : [],
      mergeRequests: finalMergeRequests,
      accessGrants: mergedGrants,
    });
  },

  createSnapshot: async (label, changedNodesCount, authorHandle) => {
    const vaultKey = resolveCurrentVaultKey();
    const cfg = useSidraConfigStore.getState().config;
    const owner = authorHandle?.trim() || cfg.access.owner_handle || "@sidra.owner";
    const cleanLabel = label.trim() || `snapshot-${get().snapshots.length + 1}`;
    const currentNodes = structuredClone(useNodeStore.getState().nodes);

    let persistedBackupId: string | null = null;
    try {
      const manager = getVaultManager();
      if (manager.getVault(vaultKey)) {
        await manager.createBackup(vaultKey);
        const backups = await manager.getBackups(vaultKey);
        const newest = [...backups].sort((a, b) => b.timestamp - a.timestamp)[0];
        if (newest) persistedBackupId = newest.id;
      }
    } catch {
      persistedBackupId = null;
    }

    const entry: VcsStudioSnapshot = {
      id:
        persistedBackupId ||
        `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      timestamp: formatSnapshotTimestamp(Date.now()),
      author: owner.startsWith("@") ? owner : `@${owner}`,
      summary: `Checkpoint (${Math.max(1, currentNodes.length || changedNodesCount)} node)`,
      changedNodesCount: Math.max(1, currentNodes.length || changedNodesCount),
      nodesSnapshot: currentNodes,
    };

    const ledger = readVaultLedger(vaultKey);
    ledger.snapshotLabels = [
      {
        id: entry.id,
        label: entry.label,
        timestamp: entry.timestamp,
        author: entry.author,
        summary: entry.summary,
        changedNodesCount: entry.changedNodesCount,
      },
      ...ledger.snapshotLabels.filter((s) => s.id !== entry.id),
    ];
    writeVaultLedger(vaultKey, ledger);

    set({
      hydratedVaultId: vaultKey,
      snapshots: [entry, ...get().snapshots.filter((s) => s.id !== entry.id)],
      latestSnapshotNodes: currentNodes,
    });
    toast.success(`Snapshot "${cleanLabel}" dibuat.`);
    return entry;
  },

  rollbackSnapshot: async (snapshotId) => {
    const snap = get().snapshots.find((s) => s.id === snapshotId);
    if (!snap) return false;
    const vaultKey = resolveCurrentVaultKey();

    let restoredOk = false;
    try {
      const manager = getVaultManager();
      if (manager.getVault(vaultKey)) {
        restoredOk = await manager.restoreBackup(vaultKey, snapshotId);
        if (restoredOk) {
          const graphData = manager.getVaultGraphData(vaultKey);
          if (graphData?.nodes) {
            useNodeStore.getState().setNodes(graphData.nodes as unknown as Node[]);
          }
        }
      }
    } catch {
      restoredOk = false;
    }

    if (!restoredOk && snap.nodesSnapshot) {
      useNodeStore.getState().setNodes(structuredClone(snap.nodesSnapshot));
      restoredOk = true;
    }

    set({ activeRestoredSnapshotId: snapshotId });
    if (restoredOk) {
      toast.success(`Vault dipulihkan ke snapshot "${snap.label}".`);
    } else {
      toast.info(`Target rollback disiapkan ke snapshot "${snap.label}".`);
    }
    return restoredOk;
  },

  submitMergeRequest: (input) => {
    const vaultKey = resolveCurrentVaultKey();
    const cfg = useSidraConfigStore.getState();
    const author =
      input.authorHandle?.trim() || cfg.config.access.owner_handle || "@sidra.owner";
    const entry: VcsStudioMergeRequest = {
      id: `kmr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: input.title.trim() || "Usulan Perubahan Catatan",
      authorHandle: author.startsWith("@") ? author : `@${author}`,
      sourceBranch: input.sourceBranch?.trim() || "contributor/patch",
      targetVault:
        input.targetVault?.trim() ||
        cfg.vaultName.toLowerCase().replace(/\s+/g, "-"),
      status: "open",
      diffSummary: input.diffSummary?.trim() || "Pembaruan Markdown & YAML frontmatter",
      updatedAt: formatSnapshotTimestamp(Date.now()),
    };

    const ledger = readVaultLedger(vaultKey);
    ledger.mergeRequests = [entry, ...ledger.mergeRequests];
    writeVaultLedger(vaultKey, ledger);

    set({ hydratedVaultId: vaultKey, mergeRequests: ledger.mergeRequests });
    toast.success(`KMR "${entry.title}" dikirim ke antrean review.`);
    return entry;
  },

  mergeKmr: (kmrId) => {
    const vaultKey = resolveCurrentVaultKey();
    const target = get().mergeRequests.find((k) => k.id === kmrId);
    if (!target || target.status === "merged") return;

    const nextKmr = get().mergeRequests.map((k) =>
      k.id === kmrId
        ? { ...k, status: "merged" as const, updatedAt: formatSnapshotTimestamp(Date.now()) }
        : k,
    );

    const mergeSnap: VcsStudioSnapshot = {
      id: `snap-merge-${kmrId}`,
      label: `merge-${kmrId}`,
      timestamp: formatSnapshotTimestamp(Date.now()),
      author: target.authorHandle,
      summary: `Merge ${target.title}`,
      changedNodesCount: Math.max(1, useNodeStore.getState().nodes.length),
      nodesSnapshot: structuredClone(useNodeStore.getState().nodes),
    };

    const ledger = readVaultLedger(vaultKey);
    ledger.mergeRequests = nextKmr;
    ledger.snapshotLabels = [
      {
        id: mergeSnap.id,
        label: mergeSnap.label,
        timestamp: mergeSnap.timestamp,
        author: mergeSnap.author,
        summary: mergeSnap.summary,
        changedNodesCount: mergeSnap.changedNodesCount,
      },
      ...ledger.snapshotLabels,
    ];
    writeVaultLedger(vaultKey, ledger);

    // Sinkronkan status jika KMR berasal dari Supabase UUID
    if (/^[0-9a-f-]{36}$/i.test(kmrId)) {
      void supabase.auth.getUser().then(({ data }) => {
        if (data?.user) {
          void VcsCloudService.updateMergeRequestStatus(kmrId, "merged", data.user.id).catch(
            () => undefined,
          );
        }
      });
    }

    set({
      mergeRequests: nextKmr,
      snapshots: [mergeSnap, ...get().snapshots],
    });
    toast.success(`KMR "${target.title}" berhasil di-merge dan snapshot tercatat.`);
  },

  grantAccess: (input) => {
    const raw = input.handle.trim();
    if (!raw) {
      toast.error("Masukkan handle @username atau email kolaborator.");
      return null;
    }
    const vaultKey = resolveCurrentVaultKey();
    const isEmail = raw.includes("@") && !raw.startsWith("@") && raw.includes(".");
    const handle = isEmail ? raw : raw.startsWith("@") ? raw : `@${raw}`;
    const grant: VaultAccessGrant = {
      id: `grant-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      handle,
      role: input.role,
      scope: input.scope,
      targetLabel: input.targetLabel,
      crud: input.crud ?? ROLE_CRUD_DEFAULT[input.role],
      timeWindow: input.timeWindow ?? "permanent",
      grantedAt: formatSnapshotTimestamp(Date.now()),
      source: "local",
    };

    const ledger = readVaultLedger(vaultKey);
    ledger.accessGrants = [grant, ...ledger.accessGrants];
    writeVaultLedger(vaultKey, ledger);

    set({ hydratedVaultId: vaultKey, accessGrants: ledger.accessGrants });
    toast.success(`Akses ${input.role} (${grant.timeWindow}) diberikan ke ${handle}.`);
    return grant;
  },

  updateAccessGrantRole: (grantId, role) => {
    const vaultKey = resolveCurrentVaultKey();
    const target = get().accessGrants.find((g) => g.id === grantId);
    if (!target || target.role === role) return;

    const nextCrud = ROLE_CRUD_DEFAULT[role] || "Read";
    const nextGrants = get().accessGrants.map((g) =>
      g.id === grantId ? { ...g, role, crud: nextCrud } : g,
    );

    const ledger = readVaultLedger(vaultKey);
    ledger.accessGrants = ledger.accessGrants.map((g) =>
      g.id === grantId ? { ...g, role, crud: nextCrud } : g,
    );
    writeVaultLedger(vaultKey, ledger);

    const uuidRe = /^[0-9a-f-]{36}$/i;
    const targetVaultId = target.vaultId || (uuidRe.test(vaultKey) ? vaultKey : null);
    const targetUserId = target.userId;
    const dbRoles: readonly VaultMemberRole[] = [
      "admin",
      "editor",
      "contributor",
      "commenter",
      "viewer",
      "guest",
    ];
    if (
      target.source === "cloud" &&
      targetVaultId &&
      targetUserId &&
      uuidRe.test(targetUserId) &&
      dbRoles.includes(role as VaultMemberRole)
    ) {
      void (async () => {
        try {
          const { data } = await supabase.auth.getUser();
          const actorId = data?.user?.id;
          if (actorId && uuidRe.test(actorId)) {
            await VaultMemberService.addOrUpdateMember(
              targetVaultId,
              targetUserId,
              role as VaultMemberRole,
              actorId,
            );
          }
        } catch {
          // Graceful fallback if offline
        }
      })();
    }

    set({ accessGrants: nextGrants });
    toast.success(`Izin ${target.handle} diubah ke ${role}.`);
  },

  revokeAccess: (grantId) => {
    const vaultKey = resolveCurrentVaultKey();
    const target = get().accessGrants.find((g) => g.id === grantId);
    const nextGrants = get().accessGrants.filter((g) => g.id !== grantId);

    const ledger = readVaultLedger(vaultKey);
    ledger.accessGrants = ledger.accessGrants.filter((g) => g.id !== grantId);
    writeVaultLedger(vaultKey, ledger);

    const uuidRe = /^[0-9a-f-]{36}$/i;
    const targetVaultId = target?.vaultId || (uuidRe.test(vaultKey) ? vaultKey : null);
    const targetUserId = target?.userId;
    if (
      target?.source === "cloud" &&
      targetVaultId &&
      targetUserId &&
      uuidRe.test(targetUserId)
    ) {
      void (async () => {
        try {
          const { data } = await supabase.auth.getUser();
          const actorId = data?.user?.id;
          if (actorId && uuidRe.test(actorId)) {
            await VaultMemberService.removeMember(targetVaultId, targetUserId, actorId);
          }
        } catch {
          // Graceful fallback if cloud revocation fails offline
        }
      })();
    }

    set({ accessGrants: nextGrants });
    toast.info("Hak akses kolaborator dicabut.");
  },

  resetVcsStudio: () => {
    if (typeof window !== "undefined") {
      try {
        for (let i = window.localStorage.length - 1; i >= 0; i--) {
          const key = window.localStorage.key(i);
          if (key?.startsWith(VCS_STORAGE_PREFIX)) {
            window.localStorage.removeItem(key);
          }
        }
      } catch {
        // Ignore storage errors in restricted environments.
      }
    }
    set({
      hydratedVaultId: null,
      snapshots: [],
      latestSnapshotNodes: [],
      mergeRequests: [],
      accessGrants: [],
      diffSample: { ...EMPTY_DIFF_SAMPLE },
      diffMergePreview: VcsDiffEngine.threeWayMerge("", "", ""),
      activeRestoredSnapshotId: null,
    });
  },
}));
