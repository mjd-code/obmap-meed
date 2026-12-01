import { History } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/global/ui/dialog";
import type { DashboardVaultController } from "@/domains/dashboard/shared/hooks/useDashboardVaultController";
import { DashboardQuickCreatePresetDialog } from "@/domains/dashboard/components/DashboardQuickCreatePresetDialog";
import { VaultBackupPanel } from "@/domains/vault/components/VaultBackupPanel";
import { ExportToFileSystem } from "@/domains/vault/components/VaultExportToFileSystem";

interface DashboardModalsHostProps {
  ctrl: DashboardVaultController;
}

/**
 * Shared Radix dialog host for Core Preset creation, vault backups, file-system
 * export, and destructive delete/leave confirmations across Unified Profile Hub views.
 */
export function DashboardModalsHost({ ctrl }: DashboardModalsHostProps) {
  const navigate = useNavigate();
  const exportVault = ctrl.exportVaultId
    ? ctrl.portfolioVaults.find((v) => v.id === ctrl.exportVaultId) ?? null
    : null;

  return (
    <>
      <DashboardQuickCreatePresetDialog
        presetId={ctrl.createPresetId}
        isAuthenticated={ctrl.isAuthenticated}
        vaultCount={ctrl.portfolioVaults.length}
        onOpenChange={(open) => {
          if (!open) ctrl.setCreatePresetId(null);
        }}
        onCreateVault={ctrl.handleCreatePresetVault}
        onOpenExistingFolder={ctrl.handleOpenExistingFolderVault}
      />

      <Dialog
        open={Boolean(ctrl.backupVaultId)}
        onOpenChange={(open) => {
          if (!open) ctrl.setBackupVaultId(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[82vh] max-w-[calc(100vw-2rem)]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-primary" /> Cadangan Vault
            </DialogTitle>
          </DialogHeader>
          {ctrl.backupVaultId && (
            <VaultBackupPanel
              vaultId={ctrl.backupVaultId}
              backups={ctrl.backups[ctrl.backupVaultId] ?? []}
              onRestore={(backupId) =>
                void ctrl.handleRestoreBackup(ctrl.backupVaultId!, backupId)
              }
              onDelete={(backupId) => void ctrl.handleDeleteBackup(backupId)}
              onManualBackup={() => void ctrl.handleCreateManualBackup(ctrl.backupVaultId!)}
              onOpenSettings={() => {
                ctrl.setBackupVaultId(null);
                navigate("/settings");
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {exportVault && (
        <ExportToFileSystem
          vaultName={exportVault.name}
          nodes={exportVault.nodes}
          open={Boolean(ctrl.exportVaultId)}
          onOpenChange={(open) => {
            if (!open) ctrl.setExportVaultId(null);
          }}
          hideTrigger
        />
      )}

      <ConfirmDestructiveDialog
        open={Boolean(ctrl.pendingConfirm)}
        onOpenChange={(open) => {
          if (!open) ctrl.setPendingConfirm(null);
        }}
        title={
          ctrl.pendingConfirm?.kind === "leave"
            ? "Keluar dari Vault Kolaborasi?"
            : "Hapus Vault Permanen?"
        }
        description={
          ctrl.pendingConfirm?.kind === "leave"
            ? `Anda akan kehilangan akses kolaborasi ke "${ctrl.pendingConfirm?.vaultName}".`
            : `Seluruh catatan dan riwayat lokal untuk "${ctrl.pendingConfirm?.vaultName}" akan dihapus dari penyimpanan vault ini.`
        }
        confirmLabel={
          ctrl.pendingConfirm?.kind === "leave" ? "Ya, Keluar" : "Ya, Hapus Vault"
        }
        variant={ctrl.pendingConfirm?.kind === "leave" ? "warning" : "destructive"}
        onConfirm={ctrl.confirmPendingAction}
      />
    </>
  );
}
