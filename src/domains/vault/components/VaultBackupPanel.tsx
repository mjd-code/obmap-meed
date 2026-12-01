import { useState } from "react";
import { History, RotateCcw, Settings, Trash2, Download } from "lucide-react";
import { Button } from "@/global/ui/button";
import { ScrollArea } from "@/global/ui/scroll-area";
import { Badge } from "@/global/ui/badge";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

interface BackupSnapshot {
  id: string;
  vaultId: string;
  timestamp: number;
  nodeCount: number;
  linkCount: number;
  description: string;
}

interface VaultBackupPanelProps {
  vaultId: string;
  backups: BackupSnapshot[];
  onRestore: (backupId: string) => void;
  onDelete: (backupId: string) => void;
  onManualBackup: () => void;
  onOpenSettings: () => void;
}

export const VaultBackupPanel = ({
  vaultId: _vaultId,
  backups,
  onRestore,
  onDelete,
  onManualBackup,
  onOpenSettings,
}: VaultBackupPanelProps) => {
  const [pendingAction, setPendingAction] = useState<{
    kind: "restore" | "delete";
    backupId: string;
    description: string;
  } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenSettings}
          aria-label="Pengaturan cadangan otomatis"
          title="Pengaturan cadangan otomatis"
        >
          <Settings className="w-4 h-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            onManualBackup();
            toast.success("Snapshot cadangan manual dibuat");
          }}
        >
          <Download className="w-4 h-4 mr-2" />
          Buat Cadangan
        </Button>
      </div>

      <ScrollArea className="h-[400px] pr-4">
        {backups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <History className="w-12 h-12 text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">Belum ada cadangan</p>
            <p className="text-xs text-muted-foreground mt-1">
              Cadangan dibuat otomatis sesuai pengaturan Anda
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {backups.map((backup, index) => (
              <div
                key={backup.id}
                className="border border-border rounded-lg p-4 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      {index === 0 && (
                        <Badge variant="default" className="text-xs">Terbaru</Badge>
                      )}
                      <span className="text-sm font-medium">
                        {formatDistanceToNow(backup.timestamp, { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      {backup.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span>{backup.nodeCount} catatan</span>
                      <span>{backup.linkCount} relasi</span>
                      <span>{new Date(backup.timestamp).toLocaleString("id-ID")}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setPendingAction({
                          kind: "restore",
                          backupId: backup.id,
                          description: backup.description,
                        })
                      }
                    >
                      <RotateCcw className="w-4 h-4 mr-2" />
                      Pulihkan
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Hapus cadangan ini"
                      onClick={() =>
                        setPendingAction({
                          kind: "delete",
                          backupId: backup.id,
                          description: backup.description,
                        })
                      }
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <ConfirmDestructiveDialog
        open={Boolean(pendingAction)}
        onOpenChange={(next) => {
          if (!next) setPendingAction(null);
        }}
        variant={pendingAction?.kind === "restore" ? "warning" : "destructive"}
        title={
          pendingAction?.kind === "restore"
            ? "Pulihkan Cadangan Vault?"
            : "Hapus Snapshot Cadangan?"
        }
        description={
          pendingAction?.kind === "restore"
            ? `Pulihkan vault ke "${pendingAction.description}"? Kondisi vault saat ini akan digantikan oleh snapshot tersebut.`
            : `Snapshot "${pendingAction?.description ?? ""}" akan dihapus permanen.`
        }
        confirmLabel={pendingAction?.kind === "restore" ? "Ya, Pulihkan" : "Hapus Cadangan"}
        onConfirm={() => {
          if (!pendingAction) return;
          if (pendingAction.kind === "restore") {
            onRestore(pendingAction.backupId);
          } else {
            onDelete(pendingAction.backupId);
          }
          setPendingAction(null);
        }}
      />
    </div>
  );
};
