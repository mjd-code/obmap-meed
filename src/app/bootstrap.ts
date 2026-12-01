/**
 * Application bootstrap
 *
 * Registers every long-lived service in the DI container so features can
 * resolve them through `useService` instead of importing singletons directly.
 */

import { container, ServiceIds } from "@/global/utils/container";
import { eventBus } from "@/global/stores/events";
import { extensionHost } from "@sidra/sdk";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { VaultStorage } from "@/domains/vault/shared/api/VaultStorage";
import { vaultSyncService } from "@/domains/vault/shared/api/VaultSyncService";
import { VaultBackupService } from "@/domains/vault/shared/api/VaultBackupService";
import { GraphService } from "@/domains/graph/shared/api/GraphService";
import { RelationshipMapper } from "@/domains/graph/shared/api/RelationshipMapper";
import { ContentParser } from "@/domains/metadata/shared/utils/content-parser";
import { getFileSystemService } from "@/domains/vault/shared/api/FileSystemServiceSingleton";
import { importExportService } from "@/domains/vault/shared/api/ImportExportService";
import { supabase } from "@/global/api/supabaseClient";
import { commandRegistry } from "@/global/utils/commandRegistry";
import { registerEditorCommands } from "@/domains/editor/shared/api/editorCommands";
import { syncEngine } from "@/domains/sync/shared/api/SyncEngine";
import { syncCoordinator } from "@/domains/sync/shared/api/SyncCoordinator";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";

let bootstrapped = false;

export function bootstrapApp(): void {
  if (bootstrapped) return;
  bootstrapped = true;

  // Synchronous boot paint before initial React mount to prevent FOUC (UI-STEP-01)
  useThemeStore.getState().hydrateAppearanceOnBoot();

  container.registerInstance(ServiceIds.EventBus, eventBus);
  container.registerInstance(ServiceIds.ExtensionHost, extensionHost);
  container.registerInstance(ServiceIds.SupabaseClient, supabase);

  container.registerInstance(ServiceIds.VaultManager, getVaultManager());
  container.register(ServiceIds.VaultStorage, () => new VaultStorage());
  container.registerInstance(ServiceIds.VaultSyncService, vaultSyncService);
  container.register(
    ServiceIds.VaultBackupService,
    () => new VaultBackupService(),
  );

  container.register(ServiceIds.GraphService, () => new GraphService());
  container.register(
    ServiceIds.RelationshipMapper,
    () => new RelationshipMapper(),
  );
  container.register(ServiceIds.ContentParser, () => new ContentParser());

  container.registerInstance(
    ServiceIds.FileSystemService,
    getFileSystemService(),
  );

  container.registerInstance(
    ServiceIds.ImportExportService,
    importExportService,
  );

  container.registerInstance(ServiceIds.CommandRegistry, commandRegistry);
  registerEditorCommands();
  commandRegistry.register({
    id: "collaboration:open-share-drawer",
    name: "Share & Publish",
    section: "Collaboration",
    hotkey: "Mod-Shift-S",
    run: () => useUIStore.getState().openShareDrawer({ tab: "share" }),
  });

  // Sync engine owns dirty tracking, conflict copies and the offline queue.
  syncEngine.attachVaultManager(getVaultManager());
  container.registerInstance(ServiceIds.SyncEngine, syncEngine);
  void syncEngine.replayQueue();

  // The coordinator owns when syncs run: one auth subscription, one online
  // listener, mutex + debounce so overlapping triggers collapse into one sync.
  syncCoordinator.start();
}
