/**
 * Vault Overview & Vault Storage Host (`vault_overview` / `vault_import_export` — Fase 5D-3).
 */

import { useState } from "react";
import { History, FileArchive } from "lucide-react";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/global/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/global/ui/tabs";
import { VaultStorageSelector } from "@/domains/vault/components/VaultStorageSelector";
import { VaultBackupPanel } from "@/domains/vault/components/VaultBackupPanel";
import { VaultBackupSettingsContent } from "@/domains/vault/components/VaultBackupSettings";
import { ExportToFileSystem } from "@/domains/vault/components/VaultExportToFileSystem";
import { VaultPortfolioGrid } from "@/domains/vault/components/VaultPortfolioGrid";
import { ImportExportPanel } from "@/domains/workspace/components/WorkspaceImportExportPanel";
import { useUIStore } from "@/global/stores";
import { ActiveVaultHeroCard } from "@/domains/settings/components/ActiveVaultHeroCard";
import { SettingsIdealReferencePackCard } from "@/domains/settings/components/SettingsIdealReferencePackCard";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import {
  useSettingsVaultController,
  type VaultSettingsTab,
} from "@/domains/settings/shared/hooks/useSettingsVaultController";

export interface VaultSettingsProps {
  initialTab?: VaultSettingsTab;
  hideTabs?: boolean;
}

export function VaultSettings({ initialTab = "vaults", hideTabs = false }: VaultSettingsProps) {
  const controller = useSettingsVaultController(initialTab);
  const [exportVaultId, setExportVaultId] = useState<string | null>(null);
  const [pendingVaultAction, setPendingVaultAction] = useState<{
    kind: "delete" | "leave";
    vaultId: string;
  } | null>(null);

  if (!controller.isInitialized) {
    return (
      <p className="py-12 text-sm text-muted-foreground text-center">
        Memuat ruang kerja vault…
      </p>
    );
  }

  const exportVault = exportVaultId
    ? controller.vaults.find((v) => v.id === exportVaultId) ?? controller.activeVault
    : null;

  const overviewContent = (
    <div className="space-y-6">
      <ActiveVaultHeroCard
        activeVault={controller.activeVault}
        backupsCount={
          controller.activeVaultId ? controller.backups[controller.activeVaultId]?.length ?? 0 : 0
        }
        onRenameVault={controller.handleRenameVault}
        onSaveCheckpoint={() => {
          if (controller.activeVaultId) {
            void controller.handleCreateManualBackup(controller.activeVaultId, true);
          }
        }}
        onOpenExport={() => {
          if (controller.activeVaultId) setExportVaultId(controller.activeVaultId);
        }}
        onOpenShare={() =>
          useUIStore.getState().openShareDrawer({ tab: "publish", scope: "vault" })
        }
      />

      <SettingsIdealReferencePackCard
        defaultCollapsed={controller.vaults.length >= 2}
        existingVaultNames={controller.vaults.map((v) => v.name)}
        onProvisioned={controller.loadVaults}
      />

      <VaultPortfolioGrid
        id="vault-switcher-crud"
        vaults={controller.filteredVaults}
        activeVaultId={controller.activeVaultId}
        vaultFilter={controller.vaultFilter}
        onVaultFilterChange={controller.setVaultFilter}
        vaultRoles={controller.vaultRoles}
        backups={controller.backups}
        isAuthenticated={controller.isAuthenticated}
        onOpenNewVaultSelector={() => controller.setIsSelectorOpen(true)}
        onSelectVault={controller.handleSelectVault}
        onDeleteVault={(vaultId) => setPendingVaultAction({ kind: "delete", vaultId })}
        onLeaveVault={(vaultId) => setPendingVaultAction({ kind: "leave", vaultId })}
        onRenameVault={controller.handleRenameVault}
        onCloudSyncChange={controller.handleCloudSyncChange}
        onAttachFolder={controller.handleAttachFolder}
        onOpenBackups={controller.setBackupVaultId}
        onExportVault={(vid) => setExportVaultId(vid)}
      />
    </div>
  );

  const backupsSection = (
    <SettingsSectionCard
      icon={History}
      title="Riwayat Cadangan Snapshot"
      description={
        controller.activeVault
          ? `Mengelola cadangan otomatis dan pemulihan snapshot untuk "${controller.activeVault.name}".`
          : "Pilih vault terlebih dahulu untuk mengelola cadangan snapshot."
      }
    >
      {controller.activeVaultId ? (
        <VaultBackupPanel
          vaultId={controller.activeVaultId}
          backups={controller.backups[controller.activeVaultId] || []}
          onRestore={(backupId) =>
            controller.handleRestoreBackup(
              controller.activeVaultId!,
              backupId,
              "Cadangan berhasil dipulihkan",
              "Pemulihan cadangan gagal",
            )
          }
          onDelete={controller.handleDeleteBackup}
          onManualBackup={() =>
            controller.handleCreateManualBackup(controller.activeVaultId!, true)
          }
          onOpenSettings={() => controller.setSettingsVaultId(controller.activeVaultId)}
        />
      ) : (
        <p className="text-xs text-muted-foreground text-center py-6">
          Tidak ada vault yang sedang aktif. Buka salah satu vault di Vault Overview.
        </p>
      )}
    </SettingsSectionCard>
  );

  const importExportSection = (
    <SettingsSectionCard
      icon={FileArchive}
      title="Impor & Ekspor Berkas Vault"
      description={
        controller.activeVault
          ? `Ekspor atau impor berkas Markdown/Obsidian/.zip ke dalam vault aktif "${controller.activeVault.name}".`
          : "Pilih vault terlebih dahulu."
      }
    >
      <ImportExportPanel
        nodes={(controller.activeVaultId ? controller.getVaultNodes(controller.activeVaultId) : []) as never[]}
        onImportComplete={controller.handleImportComplete}
      />
    </SettingsSectionCard>
  );

  return (
    <div className="space-y-6">
      {hideTabs ? (
        initialTab === "backups" ? (
          backupsSection
        ) : initialTab === "import-export" ? (
          importExportSection
        ) : (
          overviewContent
        )
      ) : (
        <Tabs value={controller.activeTab} onValueChange={controller.setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 h-10 p-1 bg-muted/60">
            <TabsTrigger value="vaults" className="text-xs sm:text-sm font-medium">Vault Overview</TabsTrigger>
            <TabsTrigger value="backups" className="text-xs sm:text-sm font-medium">Checkpoints</TabsTrigger>
            <TabsTrigger value="import-export" className="text-xs sm:text-sm font-medium">Import & Export</TabsTrigger>
          </TabsList>
          <TabsContent value="vaults" className="mt-4">{overviewContent}</TabsContent>
          <TabsContent value="backups" className="mt-4">{backupsSection}</TabsContent>
          <TabsContent value="import-export" className="mt-4">{importExportSection}</TabsContent>
        </Tabs>
      )}

      <VaultStorageSelector
        open={controller.isSelectorOpen}
        onOpenChange={controller.setIsSelectorOpen}
        onCreateFolderVault={controller.handleCreateFolderVault}
        onOpenFolderVault={controller.handleOpenFolderVault}
        onCreateCloudVault={controller.handleCreateCloudVault}
        onVaultCreated={controller.handleSelectVault}
        isAuthenticated={controller.isAuthenticated}
      />

      {exportVault && (
        <ExportToFileSystem
          vaultName={exportVault.name}
          nodes={controller.getVaultNodes(exportVault.id) as never[]}
          open={Boolean(exportVaultId)}
          onOpenChange={(open) => {
            if (!open) setExportVaultId(null);
          }}
          hideTrigger
        />
      )}

      <Dialog open={!!controller.backupVaultId} onOpenChange={() => controller.setBackupVaultId(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <History className="w-4 h-4 text-primary" /> Cadangan Vault
            </DialogTitle>
          </DialogHeader>
          {controller.backupVaultId && (
            <VaultBackupPanel
              vaultId={controller.backupVaultId}
              backups={controller.backups[controller.backupVaultId] || []}
              onRestore={(backupId) =>
                controller.handleRestoreBackup(
                  controller.backupVaultId!,
                  backupId,
                  "Cadangan dipulihkan",
                  "Gagal memulihkan cadangan",
                )
              }
              onDelete={controller.handleDeleteBackup}
              onManualBackup={() => controller.handleCreateManualBackup(controller.backupVaultId!, false)}
              onOpenSettings={() => {
                controller.setSettingsVaultId(controller.backupVaultId);
                controller.setBackupVaultId(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!controller.settingsVaultId} onOpenChange={() => controller.setSettingsVaultId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Pengaturan Cadangan Otomatis</DialogTitle>
          </DialogHeader>
          {controller.settingsVaultId && (
            <VaultBackupSettingsContent
              config={
                controller.backupConfigs[controller.settingsVaultId] || {
                  timeIntervalMinutes: 10,
                  changeThreshold: 5,
                  maxSnapshots: 20,
                }
              }
              onSave={(newConfig) => controller.handleSaveBackupConfig(controller.settingsVaultId!, newConfig)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDestructiveDialog
        open={Boolean(pendingVaultAction)}
        onOpenChange={(next) => {
          if (!next) setPendingVaultAction(null);
        }}
        title={pendingVaultAction?.kind === "leave" ? "Tinggalkan Vault Kolaborasi?" : "Hapus Vault Permanen?"}
        description={
          pendingVaultAction?.kind === "leave"
            ? "Anda tidak akan dapat mengakses vault ini lagi kecuali diundang kembali oleh pemilik atau admin."
            : "Seluruh catatan, tautan, dan cadangan di dalam vault ini akan dihapus dari perangkat."
        }
        confirmLabel={pendingVaultAction?.kind === "leave" ? "Ya, Keluar" : "Ya, Hapus Vault"}
        onConfirm={async () => {
          if (!pendingVaultAction) return;
          if (pendingVaultAction.kind === "leave") await controller.handleLeaveVault(pendingVaultAction.vaultId);
          else await controller.handleDeleteVault(pendingVaultAction.vaultId);
          setPendingVaultAction(null);
        }}
      />
    </div>
  );
}
