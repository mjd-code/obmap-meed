import React from "react";
import type { UserWithRole } from "@/types/admin";
import type { AppRole } from "@/types/collaboration";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/global/ui/dialog";
import { Calendar, Database } from "lucide-react";

export type PendingUserAction =
  | { kind: "role"; user: UserWithRole; nextRole: AppRole }
  | { kind: "suspend"; user: UserWithRole }
  | null;

interface AdminUserInspectDialogsProps {
  inspectUser: UserWithRole | null;
  onCloseInspect: () => void;
  pendingAction: PendingUserAction;
  onClosePending: () => void;
  updatingId: string | null;
  onRoleChange: (userId: string, nextRole: AppRole) => Promise<void> | void;
  onToggleSuspension: (userId: string, currentStatus?: string) => Promise<void> | void;
}

export const AdminUserInspectDialogs: React.FC<AdminUserInspectDialogsProps> = ({
  inspectUser,
  onCloseInspect,
  pendingAction,
  onClosePending,
  updatingId,
  onRoleChange,
  onToggleSuspension,
}) => {
  return (
    <>
      {inspectUser && (
        <Dialog open={!!inspectUser} onOpenChange={onCloseInspect}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base flex items-center gap-2">
                <Database className="w-4 h-4 text-primary" />
                Rincian Akun & Vault
              </DialogTitle>
              <DialogDescription className="text-xs">
                Informasi detail akun pengguna terdaftar pada basis data.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <div className="p-3 rounded-lg border bg-muted/20 space-y-1">
                <p className="font-semibold text-foreground text-sm">{inspectUser.display_name || "Tanpa Nama"}</p>
                <p className="text-muted-foreground">{inspectUser.email}</p>
                <p className="font-mono sidra-text-2xs text-muted-foreground">UUID: {inspectUser.id}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2.5 rounded-lg border bg-card">
                  <p className="text-muted-foreground sidra-text-xs">Total Vault Dimiliki</p>
                  <p className="text-lg font-bold text-foreground mt-0.5">{inspectUser.vault_count || 0}</p>
                </div>
                <div className="p-2.5 rounded-lg border bg-card">
                  <p className="text-muted-foreground sidra-text-xs">Status Akses</p>
                  <p className="text-sm font-bold text-foreground mt-1 capitalize">{inspectUser.status || "active"}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-muted-foreground pt-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Terdaftar: {new Date(inspectUser.created_at).toLocaleDateString("id-ID", { dateStyle: "long" })}</span>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDestructiveDialog
        open={Boolean(pendingAction)}
        onOpenChange={(next) => {
          if (!next) onClosePending();
        }}
        variant={
          pendingAction?.kind === "suspend" && pendingAction.user.status === "suspended"
            ? "warning"
            : pendingAction?.kind === "role" && pendingAction.nextRole === "member"
              ? "warning"
              : "destructive"
        }
        title={
          pendingAction?.kind === "role"
            ? `Ubah Peran ke ${pendingAction.nextRole === "superadmin" ? "Superadmin" : "Member"}?`
            : pendingAction?.user.status === "suspended"
              ? "Aktifkan Kembali Akun Pengguna?"
              : "Tangguhkan (Suspend) Akun Pengguna?"
        }
        description={
          pendingAction?.kind === "role"
            ? `Pengguna ${pendingAction.user.email || pendingAction.user.display_name || pendingAction.user.id} akan memperoleh hak akses peran "${pendingAction.nextRole}".`
            : pendingAction?.user.status === "suspended"
              ? `Akun ${pendingAction?.user.email || pendingAction?.user.id || ""} akan dapat masuk kembali ke platform.`
              : `Akun ${pendingAction?.user.email || pendingAction?.user.id || ""} akan diblokir dari sesi masuk hingga diaktifkan kembali.`
        }
        confirmLabel={
          pendingAction?.kind === "role"
            ? "Ubah Peran"
            : pendingAction?.user.status === "suspended"
              ? "Ya, Aktifkan"
              : "Ya, Tangguhkan"
        }
        loading={Boolean(pendingAction && updatingId === pendingAction.user.id)}
        onConfirm={async () => {
          if (!pendingAction) return;
          if (pendingAction.kind === "role") {
            await onRoleChange(pendingAction.user.id, pendingAction.nextRole);
          } else {
            await onToggleSuspension(pendingAction.user.id, pendingAction.user.status);
          }
          onClosePending();
        }}
      />
    </>
  );
};
