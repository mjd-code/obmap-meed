import type { VaultMemberRole } from "@/types/collaboration";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { Button } from "@/global/ui/button";
import { Badge } from "@/global/ui/badge";
import { Input } from "@/global/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/global/ui/select";
import {
  ShieldCheck,
  UserPlus,
  ExternalLink,
  Mail,
  Loader2,
  Shield,
  Info,
  FolderGit2,
} from "lucide-react";
import {
  ROLE_DEFINITIONS,
  useSettingsRolesController,
} from "@/domains/settings/shared/hooks/useSettingsRolesController";
import { SettingsRolesMembersTable } from "@/domains/settings/components/SettingsRolesMembersTable";

/** Declarative view for active vault collaborator roles, invitations, and RBAC matrix. */
export function RolesSettings() {
  const ctrl = useSettingsRolesController();

  return (
    <div className="space-y-6">
      {/* 1. Superadmin Gateway Banner (Hanya muncul jika Superadmin) */}
      {ctrl.isSuperadmin && (
        <SettingsSectionCard
          className="border-primary/30 bg-primary/5"
          icon={ShieldCheck}
          title="Akses Khusus Superadmin Platform"
          description="Anda memiliki hak akses tertinggi untuk mengelola seluruh pengguna dan subsistem."
          actions={
            <Button size="sm" onClick={ctrl.openAdminCockpit} className="gap-1.5 text-xs h-8">
              Buka Cockpit Admin
              <ExternalLink className="w-3 h-3" />
            </Button>
          }
        >
          <span className="sidra-text-2xs text-muted-foreground">
            Kelola pengguna, persetujuan akademisi, dan audit platform di panel Admin Cockpit.
          </span>
        </SettingsSectionCard>
      )}

      {/* 2. Manajer Anggota Vault Aktif */}
      <SettingsSectionCard
        icon={FolderGit2}
        title="Kolaborator Vault Aktif"
        description="Kelola siapa saja yang memiliki akses menulis, meninjau, dan menerbitkan catatan di ruang kerja ini."
        badge={
          ctrl.currentVaultId ? (
            <Badge variant="outline" className="sidra-text-xs font-mono">
              Vault ID: {ctrl.currentVaultId.substring(0, 8)}...
            </Badge>
          ) : undefined
        }
      >
          {ctrl.permissions.canManageMembers ? (
            <form onSubmit={ctrl.handleInviteMember} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="email"
                  placeholder="Ketik email pengguna terdaftar..."
                  value={ctrl.inviteEmail}
                  onChange={(e) => ctrl.setInviteEmail(e.target.value)}
                  className="pl-8 h-9 text-xs"
                  required
                />
              </div>

              <div className="w-full sm:w-44">
                <Select
                  value={ctrl.selectedRole}
                  onValueChange={(val) => ctrl.setSelectedRole(val as VaultMemberRole)}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Full access</SelectItem>
                    <SelectItem value="editor">Can edit</SelectItem>
                    <SelectItem value="contributor">Can contribute</SelectItem>
                    <SelectItem value="commenter">Can comment</SelectItem>
                    <SelectItem value="viewer">Can view</SelectItem>
                    <SelectItem value="guest">Can view (Guest)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" disabled={ctrl.inviting} size="sm" className="h-9 text-xs gap-1.5 shrink-0">
                {ctrl.inviting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5" />
                )}
                Undang Anggota
              </Button>
            </form>
          ) : (
            <div className="p-3 bg-muted/30 border rounded-lg text-xs text-muted-foreground flex items-center gap-2">
              <Info className="w-4 h-4 text-primary shrink-0" />
              <span>
                Hanya Pemilik atau Admin vault yang memiliki hak untuk menambah dan mengubah anggota.
              </span>
            </div>
          )}

          <div id="active-collaborators">
            <SettingsRolesMembersTable
              members={ctrl.members}
              loadingMembers={ctrl.loadingMembers}
              canManageMembers={ctrl.permissions.canManageMembers}
              currentUserId={ctrl.userId}
              onRoleChange={ctrl.handleRoleChange}
              onRemoveMember={ctrl.handleRemoveMember}
            />
          </div>
      </SettingsSectionCard>

      {/* 3. Matriks Edukasi Peran */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Panduan Tingkatan Hak Akses (RBAC Matrix)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ROLE_DEFINITIONS.map((r) => (
            <div key={r.role} className="p-3 rounded-lg border bg-card/60 flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-foreground">{r.name}</p>
                <p className="sidra-text-xs text-muted-foreground mt-0.5">{r.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
