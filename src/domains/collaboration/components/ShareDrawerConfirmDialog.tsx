import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";

export type PendingShareConfirm =
  | { kind: "revoke"; id: string; label: string }
  | { kind: "rollback"; id: string; label: string }
  | { kind: "merge"; id: string; label: string }
  | null;

interface ShareDrawerConfirmDialogProps {
  pendingConfirm: PendingShareConfirm;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirmation modal for destructive revoke, rollback, or merge actions in the Share drawer. */
export function ShareDrawerConfirmDialog({
  pendingConfirm,
  onCancel,
  onConfirm,
}: ShareDrawerConfirmDialogProps) {
  return (
    <ConfirmDestructiveDialog
      open={Boolean(pendingConfirm)}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      variant={pendingConfirm?.kind === "revoke" ? "destructive" : "warning"}
      title={
        pendingConfirm?.kind === "revoke"
          ? "Cabut Akses Kolaborator?"
          : pendingConfirm?.kind === "rollback"
            ? "Pulihkan ke Snapshot Terpilih?"
            : "Gabungkan Permintaan Perubahan?"
      }
      description={
        pendingConfirm?.kind === "revoke"
          ? `Akses kolaborator "${pendingConfirm.label}" akan dicabut segera.`
          : pendingConfirm?.kind === "rollback"
            ? `Kondisi vault akan dipulihkan ke snapshot "${pendingConfirm.label}".`
            : `Permintaan "${pendingConfirm?.label ?? ""}" akan digabungkan ke cabang target.`
      }
      confirmLabel={
        pendingConfirm?.kind === "revoke"
          ? "Ya, Cabut Akses"
          : pendingConfirm?.kind === "rollback"
            ? "Ya, Rollback"
            : "Ya, Gabungkan"
      }
      onConfirm={onConfirm}
    />
  );
}
