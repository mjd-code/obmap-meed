/**
 * Vault lifecycle & workspace orchestration hook.
 * Bertanggung jawab atas inisialisasi vault, sinkronisasi login,
 * serta persistensi layout & config vault aktif.
 */
import { useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import {
  isLocalGuestSessionActive,
  loadSandboxDraft,
  markSandboxDraftImported,
} from "@/domains/auth/shared/utils/localGuestSession";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { toast } from "sonner";
import { syncCoordinator } from "@/domains/sync/shared/api/SyncCoordinator";
import { eventBus, EventType } from "@/global/stores/events";
import { useNodeStore, useVaultStore, useGraphStore, useUIStore } from "@/global/stores";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import type { SettingsSubId } from "@/domains/settings/shared/utils/settingsCatalog";
import { workspaceStateService } from "@/domains/workspace/shared/api/WorkspaceStateService";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { fontEngine } from "@/domains/settings/shared/api/FontEngine";
import { hydrateAndApplyVaultSnippets } from "@/domains/settings/shared/utils/cssTokenizerSanitizer";
import { addNodeAction, refreshUndoRedoState } from "@/domains/workspace/shared/api/workspaceActions";
import { ensureCorePluginsBooted, extensionHost } from "@sidra/sdk";
import type { VaultGraphConfig } from "@/domains/vault/shared/utils/vault.types";

export async function importPendingSandboxDraftIfNeeded(
  vaultManager: ReturnType<typeof getVaultManager>,
): Promise<boolean> {
  const draft = loadSandboxDraft();
  if (!draft || draft.importedIntoVaultId || !draft.content.trim()) {
    return false;
  }

  await vaultManager.initialize();
  let targetVault = vaultManager.getActiveVault();
  if (!targetVault) {
    const newId = await vaultManager.createCloudVault("My Local Vault", false);
    targetVault = vaultManager.getVault(newId);
  }
  if (!targetVault) return false;

  const existingNodes = targetVault.graphService.getGraphData().nodes;
  const alreadyPresent = existingNodes.some(
    (node) => node.name === draft.title && node.content === draft.content,
  );

  if (!alreadyPresent) {
    targetVault.graphService.setNode({
      id: `note-sandbox-${Date.now()}`,
      name: draft.title || "Sandbox Note",
      content: draft.content,
      type: "file",
      parentId: null,
      depth: 0,
      tags: ["sandbox"],
    });
    targetVault.graphService.finalizeGraph();
    await vaultManager.saveCurrentVault();
  }

  markSandboxDraftImported(targetVault.id);
  return !alreadyPresent;
}

export function useVaultLifecycle() {
  const vaultManager = getVaultManager();
  const { user, session } = useAuth();
  const isAuthenticated = !!user && !!session;

  const nodes = useNodeStore((s) => s.nodes);
  const setNodes = useNodeStore((s) => s.setNodes);
  const setSelectedNode = useNodeStore((s) => s.setSelectedNode);
  const resetNodes = useNodeStore((s) => s.reset);

  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const setCurrentVaultId = useVaultStore((s) => s.setCurrentVaultId);
  const setVaultGraphConfig = useVaultStore((s) => s.setVaultGraphConfig);
  const resetVault = useVaultStore((s) => s.reset);

  const graphConfig = useGraphStore((s) => s.config);
  const isDirty = useGraphStore((s) => s.isDirty);
  const loadConfig = useGraphStore((s) => s.loadConfig);
  const markClean = useGraphStore((s) => s.markClean);

  const loadVaultLayout = useWorkspaceStore((s) => s.loadVaultLayout);
  const renameLeaf = useWorkspaceStore((s) => s.renameLeaf);

  const loadActiveVault = useCallback(() => {
    const activeVault = vaultManager.getActiveVault();
    if (activeVault) {
      setCurrentVaultId(activeVault.id);
      setNodes(activeVault.graphService.getGraphData().nodes);
      const savedGraphConfig = vaultManager.getGraphConfig(activeVault.id) as {
        sidra_manifest_v4?: unknown;
        sidra_config_v3?: unknown;
      } | null | undefined;
      const embeddedManifest =
        savedGraphConfig?.sidra_manifest_v4 ?? savedGraphConfig?.sidra_config_v3;
      setVaultGraphConfig(savedGraphConfig as never);
      loadConfig(savedGraphConfig as never);
      refreshUndoRedoState(activeVault.id);
      loadVaultLayout(activeVault.id);
      void unifiedConfigEngine
        .hydrateVault(
          activeVault.id,
          activeVault.name,
          activeVault.directoryHandle,
          embeddedManifest,
        )
        .then(() => {
          void fontEngine.hydrateVaultFonts(activeVault.id, activeVault.directoryHandle);
          void hydrateAndApplyVaultSnippets(activeVault.id, activeVault.directoryHandle);
          void ensureCorePluginsBooted().then(() =>
            extensionHost.notifyVaultSwitched(activeVault.id),
          );
        });
      void workspaceStateService.hydrateVault(
        activeVault.id,
        activeVault.directoryHandle,
      );
    } else {
      resetVault();
      resetNodes();
      loadConfig(null);
      loadVaultLayout(null);
    }
  }, [
    vaultManager,
    setCurrentVaultId,
    setNodes,
    setVaultGraphConfig,
    loadConfig,
    resetVault,
    resetNodes,
    loadVaultLayout,
  ]);

  // Inisialisasi vault saat startup aplikasi
  useEffect(() => {
    vaultManager.initialize().then(loadActiveVault);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tanggapi event pergantian vault aktif
  useEffect(() => {
    const unsubscribe = eventBus.subscribe(EventType.VAULT_SWITCHED, () => {
      setSelectedNode(null);
      resetNodes();
      loadActiveVault();
    });
    return unsubscribe;
  }, [loadActiveVault, resetNodes, setSelectedNode]);

  // Tanggapi aksi Universal Omnibar (Ctrl/Cmd+K) di dalam workspace aktif
  useEffect(() => {
    const onOpenNote = (e: Event) => {
      const detail = (e as CustomEvent<{ nodeId?: string; title?: string }>).detail;
      if (!detail?.nodeId) return;
      const target = useNodeStore.getState().nodes.find((n) => n.id === detail.nodeId);
      if (target) {
        useNodeStore.getState().setSelectedNode(target);
        useWorkspaceStore.getState().openFile(target.id, target.name || detail.title || "Note");
      }
    };
    const onQuickCapture = (e: Event) => {
      const detail = (e as CustomEvent<{ title?: string; handled?: boolean }>).detail;
      if (!detail) return;
      detail.handled = true;
      void addNodeAction("file", isAuthenticated, { noteName: detail.title });
    };
    const onCreateFromTemplate = (e: Event) => {
      const detail = (
        e as CustomEvent<{ templateId?: string; noteName?: string; handled?: boolean }>
      ).detail;
      if (!detail) return;
      detail.handled = true;
      void addNodeAction("file", isAuthenticated, {
        templateId: detail.templateId,
        noteName: detail.noteName,
      });
    };
    const onOpenSettings = (event: Event) => {
      const detail = (
        event as CustomEvent<{ subId?: SettingsSubId; sectionId?: string }>
      ).detail;
      const subId = detail?.subId ?? "personal_profile";
      useSettingsHubStore.getState().selectSettings(subId, detail?.sectionId);
      useWorkspaceStore.getState().openView({
        type: subId === "workspace_setup" ? "workspace-setup" : "settings",
        title: subId === "workspace_setup" ? "Workspace Setup" : "Workspace Settings",
        settingsSection: subId,
      });
    };
    const onOpenShare = () => {
      useUIStore.getState().setRightSidebarOpen(true);
      useUIStore.getState().openShareDrawer({ tab: "publish" });
    };
    const onSaveCheckpoint = () => {
      const manager = getVaultManager();
      const activeVault = manager.getActiveVault();
      if (!activeVault) return;
      void manager
        .createBackup(activeVault.id)
        .then(() => {
          toast.success("Checkpoint saved");
        })
        .catch(() => {
          toast.error("Failed to save checkpoint");
        });
    };
    window.addEventListener("sidra-omnibar-open-note", onOpenNote);
    window.addEventListener("sidra-omnibar-quick-capture", onQuickCapture);
    window.addEventListener("sidra-omnibar-create-from-template", onCreateFromTemplate);
    window.addEventListener("sidra-omnibar-open-settings", onOpenSettings);
    window.addEventListener("sidra-omnibar-open-share", onOpenShare);
    window.addEventListener("sidra-omnibar-save-checkpoint", onSaveCheckpoint);
    return () => {
      window.removeEventListener("sidra-omnibar-open-note", onOpenNote);
      window.removeEventListener("sidra-omnibar-quick-capture", onQuickCapture);
      window.removeEventListener("sidra-omnibar-create-from-template", onCreateFromTemplate);
      window.removeEventListener("sidra-omnibar-open-settings", onOpenSettings);
      window.removeEventListener("sidra-omnibar-open-share", onOpenShare);
      window.removeEventListener("sidra-omnibar-save-checkpoint", onSaveCheckpoint);
    };
  }, [isAuthenticated]);

  // Sinkronisasi status autentikasi & cloud vault (menjaga Local Vault & Sandbox draft tetap utuh).
  // Keyed on auth identity so window/tab focus token refreshes NEVER reload active vaults/tabs.
  const authIdentityKey = isAuthenticated ? `authed:${user?.id ?? "session"}` : "guest";
  const lastAuthIdentityRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastAuthIdentityRef.current === authIdentityKey) return;
    lastAuthIdentityRef.current = authIdentityKey;

    const reloadVaults = async () => {
      if (isAuthenticated) {
        await syncCoordinator.requestSync("login");
        await importPendingSandboxDraftIfNeeded(vaultManager);
        loadActiveVault();
      } else if (isLocalGuestSessionActive() || vaultManager.getActiveVault()?.cloudSync === false) {
        await vaultManager.initialize();
        loadActiveVault();
      } else {
        resetVault();
        resetNodes();
      }
    };
    void reloadVaults();
  }, [authIdentityKey, isAuthenticated, loadActiveVault, resetVault, resetNodes, vaultManager]);

  // Sinkronkan judul tab jika nama note berubah
  useEffect(() => {
    nodes.forEach((node) => renameLeaf(node.id, node.name));
  }, [nodes, renameLeaf]);

  // Simpan graphConfig jika ada perubahan konfigurasi graf
  useEffect(() => {
    if (isDirty && currentVaultId) {
      vaultManager
        .setGraphConfig(currentVaultId, graphConfig as unknown as VaultGraphConfig)
        .then(markClean);
    }
  }, [isDirty, currentVaultId, graphConfig, vaultManager, markClean]);
}