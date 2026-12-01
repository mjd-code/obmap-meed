import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { slugifyPublicSegment } from "@/global/utils/publicUrl";
import type { CommunityVaultItem } from "@/global/types/domainContracts";
import {
  useDashboardVaultActions,
  type CreatePresetVaultInput,
  type PendingConfirmState,
} from "@/domains/dashboard/shared/hooks/useDashboardVaultActions";
import { useDashboardTelemetry } from "@/domains/dashboard/shared/hooks/useDashboardTelemetry";
import {
  computeYamlHealthScore,
  extractRequiredYamlKeys,
  extractVaultPrimaryMode,
  type VaultHealthSnapshot,
} from "@/domains/dashboard/shared/utils/dashboardTelemetry";
import {
  mergePortfolioVaults,
  type DashboardLocalVaultRecord,
} from "@/domains/dashboard/shared/utils/dashboardVaultMerge";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { supportsIndexedDb } from "@/domains/vault/shared/api/repositoryCapabilities";
import { useVaultSync } from "@/domains/vault/shared/hooks/useVaultSync";
import type { BackupSnapshot } from "@/domains/settings/shared/hooks/useSettingsVaultController";
import type { BackupConfig } from "@/domains/vault/shared/utils/vault.types";
import { supabase } from "@/global/api/supabaseClient";
import { EventType, eventBus } from "@/global/stores/events";
import type { VaultMemberRole } from "@/types/collaboration";

export type { CreatePresetVaultInput, PendingConfirmState };
export type VaultScopeFilter = "all" | "public" | "shared" | "private_local";
export type VaultSortMode = "recent" | "name" | "notes";

export interface UseDashboardVaultControllerParams {
  remotePublicVaults?: readonly CommunityVaultItem[];
  remoteSharedVaults?: readonly CommunityVaultItem[];
  remotePrivateLocalVaults?: readonly CommunityVaultItem[];
  initialScope?: VaultScopeFilter;
  onVaultsChanged?: () => void | Promise<void>;
}

/**
 * Headless controller orchestrating multi-vault portfolio state, cross-vault
 * telemetry, filter/sort controls, and delegated vault CRUD actions.
 */
export function useDashboardVaultController(
  params: UseDashboardVaultControllerParams = {},
) {
  const vaultManager = getVaultManager();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { isAuthenticated, syncVaultToCloud } = useVaultSync();

  const [localVaults, setLocalVaults] = useState<DashboardLocalVaultRecord[]>([]);
  const [activeVaultId, setActiveVaultId] = useState<string | null>(null);
  const [vaultRoles, setVaultRoles] = useState<Record<string, VaultMemberRole | "owner" | "none">>({});
  const [backups, setBackups] = useState<Record<string, BackupSnapshot[]>>({});
  const [backupConfigs, setBackupConfigs] = useState<Record<string, BackupConfig>>({});
  const [isReady, setIsReady] = useState(false);

  const [vaultQuery, setVaultQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<VaultScopeFilter>(params.initialScope ?? "all");
  const [sortMode, setSortMode] = useState<VaultSortMode>("recent");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");

  const [createPresetId, setCreatePresetId] = useState<string | null>(null);
  const [backupVaultId, setBackupVaultId] = useState<string | null>(null);
  const [exportVaultId, setExportVaultId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmState | null>(null);

  useEffect(() => {
    if (params.initialScope) setScopeFilter(params.initialScope);
  }, [params.initialScope]);

  const loadVaults = useCallback(async () => {
    const all = vaultManager.getAllVaults();
    const active = vaultManager.getActiveVault();
    const rolesMap: Record<string, VaultMemberRole | "owner" | "none"> = { ...vaultRoles };

    if (user) {
      try {
        const [{ data: owned }, { data: members }] = await Promise.all([
          supabase.from("user_vaults").select("id").eq("user_id", user.id),
          supabase.from("vault_members").select("vault_id, role").eq("user_id", user.id),
        ]);
        (owned ?? []).forEach((ov) => {
          rolesMap[ov.id] = "owner";
        });
        (members ?? []).forEach((mr) => {
          if (!rolesMap[mr.vault_id]) rolesMap[mr.vault_id] = mr.role as VaultMemberRole;
        });
        setVaultRoles(rolesMap);
      } catch {
        // Offline or non-authenticated test runtime
      }
    }

    const backupMap: Record<string, BackupSnapshot[]> = {};
    const configMap: Record<string, BackupConfig> = {};
    for (const v of all) {
      try {
        backupMap[v.id] = (await vaultManager.getBackups(v.id)) as BackupSnapshot[];
        configMap[v.id] = vaultManager.getBackupConfig(v.id);
      } catch {
        backupMap[v.id] = [];
      }
    }
    setBackups(backupMap);
    setBackupConfigs(configMap);

    const mapped: DashboardLocalVaultRecord[] = all.map((v) => {
      const graphData = vaultManager.getVaultGraphData(v.id) ?? { nodes: [], links: [] };
      const stats = vaultManager.getVaultStats(v.id);
      const graphCfg = vaultManager.getGraphConfig(v.id);
      const primaryMode = extractVaultPrimaryMode(graphCfg);
      const reqKeys = extractRequiredYamlKeys(graphCfg);
      return {
        id: v.id,
        slug: slugifyPublicSegment(v.name),
        name: v.name,
        location: v.location,
        cloudSync: v.cloudSync ?? false,
        primaryMode,
        notesCount: stats?.fileCount ?? graphData.nodes.filter((n) => n.type !== "folder").length,
        linkCount: graphData.links.length,
        orphanedNodes: stats?.orphanedNodes ?? 0,
        yamlScore: computeYamlHealthScore(graphData.nodes, reqKeys),
        lastModified: v.lastModified,
        isActive: active?.id === v.id,
        role: rolesMap[v.id] ?? "owner",
        backupCount: (backupMap[v.id] ?? []).length,
        nodes: graphData.nodes,
      };
    });

    setLocalVaults(mapped);
    setActiveVaultId(active?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultManager, user]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (supportsIndexedDb()) {
        try {
          await vaultManager.initialize();
        } catch {
          // Expected when browser storage is restricted
        }
      }
      if (!mounted) return;
      await loadVaults();
      if (mounted) setIsReady(true);
    })();
    const unsubs = [
      eventBus.subscribe(EventType.VAULT_CREATED, () => void loadVaults()),
      eventBus.subscribe(EventType.VAULT_SWITCHED, () => void loadVaults()),
      eventBus.subscribe(EventType.VAULT_DELETED, () => void loadVaults()),
      eventBus.subscribe(EventType.VAULT_RENAMED, () => void loadVaults()),
    ];
    return () => {
      mounted = false;
      unsubs.forEach((u) => u());
    };
  }, [vaultManager, loadVaults]);

  const portfolioVaults = useMemo(
    () =>
      mergePortfolioVaults({
        localVaults,
        remotePublicVaults: params.remotePublicVaults,
        remoteSharedVaults: params.remoteSharedVaults,
        remotePrivateLocalVaults: params.remotePrivateLocalVaults,
      }),
    [localVaults, params.remotePrivateLocalVaults, params.remotePublicVaults, params.remoteSharedVaults],
  );

  const snapshots = useMemo<VaultHealthSnapshot[]>(
    () =>
      portfolioVaults.map((v) => ({
        id: v.id,
        location: v.location,
        cloudSync: v.cloudSync,
        nodes: v.nodes,
        linkCount: v.linkCount,
        orphanedNodes: v.orphanedNodes,
      })),
    [portfolioVaults],
  );

  const totalBackupCount = useMemo(
    () => Object.values(backups).reduce((acc, list) => acc + list.length, 0),
    [backups],
  );

  const telemetry = useDashboardTelemetry(snapshots, totalBackupCount);

  const filteredVaults = useMemo(() => {
    const q = vaultQuery.trim().toLowerCase();
    const list = portfolioVaults.filter((v) => {
      if (scopeFilter === "public" && v.origin !== "public_listed" && v.origin !== "public_unlisted") return false;
      if (scopeFilter === "shared" && v.origin !== "shared") return false;
      if (scopeFilter === "private_local" && (v.origin === "public_listed" || v.origin === "public_unlisted" || v.origin === "shared")) return false;
      if (q && !v.name.toLowerCase().includes(q) && !v.description.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortMode === "name") return a.name.localeCompare(b.name);
      if (sortMode === "notes") return b.notesCount - a.notesCount;
      return b.lastModified - a.lastModified;
    });
  }, [portfolioVaults, scopeFilter, sortMode, vaultQuery]);

  const actions = useDashboardVaultActions({
    vaultManager,
    navigate,
    userId: user?.id,
    isAuthenticated,
    syncVaultToCloud,
    loadVaults,
    onVaultsChanged: params.onVaultsChanged,
    setCreatePresetId,
    pendingConfirm,
    setPendingConfirm,
  });

  const ownerHandle = profile?.username || user?.email?.split("@")[0] || null;
  const activeVault = portfolioVaults.find((v) => v.isActive) ?? portfolioVaults[0] ?? null;

  return {
    isReady,
    userId: user?.id,
    ownerHandle,
    isAuthenticated,
    activeVault,
    activeVaultId,
    portfolioVaults,
    filteredVaults,
    telemetry,
    backups,
    backupConfigs,
    vaultQuery,
    setVaultQuery,
    scopeFilter,
    setScopeFilter,
    sortMode,
    setSortMode,
    viewLayout,
    setViewLayout,
    createPresetId,
    setCreatePresetId,
    backupVaultId,
    setBackupVaultId,
    exportVaultId,
    setExportVaultId,
    pendingConfirm,
    setPendingConfirm,
    loadVaults,
    ...actions,
  };
}

export type DashboardVaultController = ReturnType<typeof useDashboardVaultController>;
