import { useCallback } from "react";
import type { NavigateFunction } from "react-router-dom";
import { toast } from "sonner";
import { seedDefaultVaultTemplatesToBundle } from "@/domains/editor/shared/utils/noteTemplateBuilder";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import {
  SIDRA_CONFIG_REL_PATH,
  sidraBundleService,
} from "@/domains/vault/shared/api/SidraBundleService";
import { VaultMemberService } from "@/domains/vault/shared/api/VaultMemberService";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { pickVaultFolder } from "@/domains/vault/shared/api/repositoryCapabilities";
import { flushVaultNodesToDirectory } from "@/domains/vault/shared/api/vaultFolderHydrator";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";

export interface CreatePresetVaultInput {
  name: string;
  presetId: string;
  storageKind: "cloud" | "folder";
  cloudSync: boolean;
  includeStarterNotes: boolean;
  launchWorkspaceSetup?: boolean;
}

export interface PendingConfirmState {
  kind: "delete" | "leave";
  vaultId: string;
  vaultName: string;
}

interface UseDashboardVaultActionsParams {
  vaultManager: ReturnType<typeof getVaultManager>;
  navigate: NavigateFunction;
  userId?: string;
  isAuthenticated: boolean;
  syncVaultToCloud: (vaultId: string) => Promise<{ success: boolean; error?: string }>;
  loadVaults: () => Promise<void>;
  onVaultsChanged?: () => void | Promise<void>;
  setCreatePresetId: (id: string | null) => void;
  pendingConfirm: PendingConfirmState | null;
  setPendingConfirm: (next: PendingConfirmState | null) => void;
}

/**
 * Action handlers for multi-vault CRUD, Core Preset seeding, Folder FS attachment,
 * cloud sync toggling, backup snapshots, and destructive confirmation execution.
 */
export function useDashboardVaultActions({
  vaultManager,
  navigate,
  userId,
  isAuthenticated,
  syncVaultToCloud,
  loadVaults,
  onVaultsChanged,
  setCreatePresetId,
  pendingConfirm,
  setPendingConfirm,
}: UseDashboardVaultActionsParams) {
  const handleOpenVaultInEditor = useCallback(
    async (vaultId: string) => {
      if (vaultManager.getVault(vaultId)) await vaultManager.switchVault(vaultId);
      navigate("/editor");
    },
    [navigate, vaultManager],
  );

  const handleOpenNoteInEditor = useCallback(
    async (vaultId: string, nodeId: string, nodeTitle: string) => {
      if (vaultId && vaultManager.getVault(vaultId) && vaultManager.getActiveVault()?.id !== vaultId) {
        await vaultManager.switchVault(vaultId);
      }
      useWorkspaceStore.getState().openFile(nodeId, nodeTitle, "tab");
      navigate("/editor");
    },
    [navigate, vaultManager],
  );

  const handleCreatePresetVault = useCallback(
    async (input: CreatePresetVaultInput): Promise<boolean> => {
      const cleanName = input.name.trim();
      if (!cleanName) return false;
      try {
        let vaultId: string;
        if (input.storageKind === "folder") {
          const dirHandle = await pickVaultFolder();
          if (!dirHandle) return false;
          vaultId = await vaultManager.openFolderVault(dirHandle, {
            createSubfolder: cleanName,
            cloudSync: input.cloudSync && isAuthenticated,
          });
        } else {
          vaultId = await vaultManager.createCloudVault(cleanName, isAuthenticated && input.cloudSync);
        }

        const { buildPresetConfigV4, buildStarterNodesForPreset } = await import(
          "@/domains/dashboard/shared/utils/presetVaultSeeder"
        );
        const vault = vaultManager.getVault(vaultId);
        const cfg = buildPresetConfigV4(vaultId, cleanName, input.presetId);
        if (vault) {
          if (input.includeStarterNotes) {
            const starterNodes = buildStarterNodesForPreset(input.presetId, cleanName);
            starterNodes.forEach((n) => vault.graphService.setNode(n));
            vault.graphService.finalizeGraph();
            vault.history.addState(starterNodes, vault.graphService.getGraphData().links);
          }
          unifiedConfigEngine.commitVaultManifestSync(vaultId, cfg, vault.directoryHandle);
          await vaultManager.setGraphConfig(vaultId, { sidra_manifest_v4: cfg });
          if (vault.directoryHandle) await flushVaultNodesToDirectory(vault, vault.directoryHandle);
        }
        await sidraBundleService.saveTextAsset(vaultId, SIDRA_CONFIG_REL_PATH, JSON.stringify(cfg, null, 2));
        await seedDefaultVaultTemplatesToBundle(vaultId, vault?.directoryHandle);
        vaultManager.startAutoBackup(vaultId);
        if (input.cloudSync && isAuthenticated) await syncVaultToCloud(vaultId);
        await loadVaults();
        await onVaultsChanged?.();
        toast.success(`Vault "${cleanName}" siap digunakan`);
        setCreatePresetId(null);
        navigate(input.launchWorkspaceSetup ? "/settings/setup" : "/editor");
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Gagal membuat vault baru.");
        return false;
      }
    },
    [isAuthenticated, loadVaults, navigate, onVaultsChanged, setCreatePresetId, syncVaultToCloud, vaultManager],
  );

  const handleOpenExistingFolderVault = useCallback(async () => {
    try {
      const handle = await pickVaultFolder();
      if (!handle) return false;
      const vaultId = await vaultManager.openFolderVault(handle);
      vaultManager.startAutoBackup(vaultId);
      await loadVaults();
      await onVaultsChanged?.();
      setCreatePresetId(null);
      navigate("/editor");
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuka folder vault.");
      return false;
    }
  }, [loadVaults, navigate, onVaultsChanged, setCreatePresetId, vaultManager]);

  const confirmPendingAction = useCallback(async () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === "delete") {
      await vaultManager.deleteVault(pendingConfirm.vaultId);
      toast.success(`Vault "${pendingConfirm.vaultName}" dihapus`);
    } else if (userId) {
      const res = await VaultMemberService.leaveVault(pendingConfirm.vaultId, userId);
      if (res.success) toast.success(`Anda keluar dari "${pendingConfirm.vaultName}"`);
      else toast.error(res.error || "Gagal meninggalkan vault");
    }
    setPendingConfirm(null);
    await loadVaults();
    await onVaultsChanged?.();
  }, [loadVaults, onVaultsChanged, pendingConfirm, setPendingConfirm, userId, vaultManager]);

  const handleRenameVault = useCallback(
    async (vaultId: string, nextName: string) => {
      const res = await vaultManager.renameVault(vaultId, nextName, userId);
      await loadVaults();
      await onVaultsChanged?.();
      if (res.success) toast.success(`Nama vault diubah ke "${nextName}"`);
      else toast.error(res.error || "Gagal mengubah nama vault");
    },
    [loadVaults, onVaultsChanged, userId, vaultManager],
  );

  const handleCloudSyncChange = useCallback(
    async (vaultId: string, enabled: boolean) => {
      const { needsCloudSync } = await vaultManager.setCloudSync(vaultId, enabled);
      await loadVaults();
      if (needsCloudSync && isAuthenticated) {
        const res = await syncVaultToCloud(vaultId);
        if (res.success) toast.success("Sinkronisasi cloud aktif");
        else toast.error(res.error || "Gagal sinkronisasi cloud");
      } else {
        toast.success(enabled ? "Cloud sync aktif" : "Cloud sync dimatikan");
      }
    },
    [isAuthenticated, loadVaults, syncVaultToCloud, vaultManager],
  );

  const handleAttachFolder = useCallback(
    async (vaultId: string) => {
      try {
        const handle = await pickVaultFolder();
        if (!handle) return;
        const ok = await vaultManager.attachFolder(vaultId, handle);
        await loadVaults();
        toast[ok ? "success" : "error"](ok ? "Folder lokal tertaut" : "Folder tidak valid");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Gagal menautkan folder");
      }
    },
    [loadVaults, vaultManager],
  );

  const handleRestoreBackup = useCallback(
    async (vaultId: string, backupId: string) => {
      const ok = await vaultManager.restoreBackup(vaultId, backupId);
      await loadVaults();
      toast[ok ? "success" : "error"](ok ? "Cadangan dipulihkan" : "Gagal memulihkan cadangan");
    },
    [loadVaults, vaultManager],
  );

  const handleDeleteBackup = useCallback(
    async (backupId: string) => {
      await vaultManager.deleteBackup(backupId);
      await loadVaults();
      toast.success("Cadangan dihapus");
    },
    [loadVaults, vaultManager],
  );

  const handleCreateManualBackup = useCallback(
    async (vaultId: string) => {
      await vaultManager.createBackup(vaultId);
      await loadVaults();
      toast.success("Snapshot cadangan dibuat");
    },
    [loadVaults, vaultManager],
  );

  return {
    handleOpenVaultInEditor,
    handleOpenNoteInEditor,
    handleCreatePresetVault,
    handleOpenExistingFolderVault,
    confirmPendingAction,
    handleRenameVault,
    handleCloudSyncChange,
    handleAttachFolder,
    handleRestoreBackup,
    handleDeleteBackup,
    handleCreateManualBackup,
  };
}
