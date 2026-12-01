import React, { useState } from "react";
import { Trash2, Loader2, Cloud } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/global/ui/avatar";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/global/ui/select";
import { VaultMemberInvitePopover } from "@/domains/vault/components/VaultMemberInvitePopover";
import {
  VAULT_MEMBER_ROLE_CONFIG,
  useVaultMemberController,
} from "@/domains/vault/shared/hooks/useVaultMemberController";
import type { VaultMemberRole } from "@/types/collaboration";

export interface VaultMemberSectionProps {
  vaultId: string;
  vaultName: string;
  isCloud: boolean;
  currentUserId?: string;
  isOwnerOrAdmin: boolean;
  onCloudSyncEnable?: () => void;
}

const INVITABLE_ROLES: VaultMemberRole[] = ["admin", "editor", "contributor", "viewer"];

/**
 * Pure declarative collaborator management panel for a cloud vault.
 */
export const VaultMemberSection: React.FC<VaultMemberSectionProps> = ({
  vaultId,
  vaultName,
  isCloud,
  currentUserId,
  isOwnerOrAdmin,
  onCloudSyncEnable,
}) => {
  const {
    members,
    loading,
    searchQuery,
    suggestions,
    isSearching,
    showSuggestions,
    setShowSuggestions,
    selectedUser,
    selectedRole,
    setSelectedRole,
    isSubmitting,
    searchBoxRef,
    handleSearchChange,
    handleSearchFocus,
    handleSelectUser,
    handleInvite,
    handleRoleChange,
    handleRemoveMember,
  } = useVaultMemberController({ vaultId, isCloud, currentUserId });

  const [pendingRemoveMember, setPendingRemoveMember] = useState<{
    userId: string;
    label: string;
  } | null>(null);

  // 1. Kondisi jika Local Vault: Tampilkan Ajakan Cloud Sync yang Ramah
  if (!isCloud) {
    return (
      <div className="p-3.5 rounded-lg border border-dashed border-border/80 bg-muted/20 text-center space-y-2">
        <div className="w-8 h-8 mx-auto rounded-full bg-primary/10 flex items-center justify-center text-primary">
          <Cloud className="w-4 h-4" />
        </div>
        <div>
          <p className="text-xs font-medium text-foreground">Kolaborasi Khusus Cloud Vault</p>
          <p className="sidra-text-xs text-muted-foreground mt-0.5">
            Aktifkan Sinkronisasi Cloud untuk mengundang kolaborator ke vault ini.
          </p>
        </div>
        {onCloudSyncEnable && (
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={onCloudSyncEnable}>
            <Cloud className="w-3.5 h-3.5" />
            Aktifkan Cloud Sync Sekarang
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-2 text-xs">
      {isOwnerOrAdmin && (
        <VaultMemberInvitePopover
          vaultName={vaultName}
          invitableRoles={INVITABLE_ROLES}
          searchBoxRef={searchBoxRef}
          searchQuery={searchQuery}
          suggestions={suggestions}
          isSearching={isSearching}
          showSuggestions={showSuggestions}
          setShowSuggestions={setShowSuggestions}
          selectedUser={selectedUser}
          selectedRole={selectedRole}
          setSelectedRole={setSelectedRole}
          isSubmitting={isSubmitting}
          onSearchChange={handleSearchChange}
          onSearchFocus={handleSearchFocus}
          onSelectUser={handleSelectUser}
          onInvite={handleInvite}
        />
      )}

      {/* Daftar Anggota Aktif */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between sidra-text-xs text-muted-foreground px-0.5">
          <span>Anggota Vault ({members.length})</span>
          {loading && <Loader2 className="w-3 h-3 animate-spin" />}
        </div>

        {members.length === 0 && !loading ? (
          <p className="sidra-text-xs text-muted-foreground text-center py-2 bg-muted/10 rounded-md border border-border/40">
            Belum ada kolaborator luar yang ditambahkan ke vault ini.
          </p>
        ) : (
          <div className="divide-y divide-border/40 rounded-md border border-border/50 bg-background/50 overflow-hidden">
            {members.map((member) => {
              const isOwnerRow = member.id.startsWith("owner-");
              const cfg = isOwnerRow
                ? { label: "Pemilik", color: "bg-success/10 text-success border-success/20" }
                : VAULT_MEMBER_ROLE_CONFIG[member.role] || VAULT_MEMBER_ROLE_CONFIG.viewer;
              const isSelf = member.user_id === currentUserId;

              return (
                <div key={member.id} className="flex items-center justify-between p-2 gap-2 hover:bg-muted/30">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar className="w-6 h-6 shrink-0">
                      <AvatarImage src={member.avatar_url || ""} />
                      <AvatarFallback className="sidra-text-2xs">
                        {(member.display_name || member.email || "U").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate sidra-text-xs">
                        {member.display_name || member.email || "Anggota"}
                        {isSelf && <span className="ml-1 sidra-text-2xs text-muted-foreground">(Anda)</span>}
                      </p>
                      <p className="sidra-text-2xs text-muted-foreground truncate">{member.email || member.user_id}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isOwnerRow ? (
                      <Badge variant="outline" className={`sidra-text-2xs h-5 px-1.5 font-medium ${cfg.color}`}>
                        Pemilik Utama
                      </Badge>
                    ) : isOwnerOrAdmin && !isSelf ? (
                      <>
                        <Select
                          value={member.role}
                          onValueChange={(val) => handleRoleChange(member.user_id, val as VaultMemberRole)}
                        >
                          <SelectTrigger className="h-6 sidra-text-2xs px-2 w-24">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {INVITABLE_ROLES.map((r) => (
                              <SelectItem key={r} value={r} className="sidra-text-xs">
                                {VAULT_MEMBER_ROLE_CONFIG[r].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10"
                          onClick={() =>
                            setPendingRemoveMember({
                              userId: member.user_id,
                              label: member.display_name || member.email || member.user_id,
                            })
                          }
                          title="Cabut Akses"
                          aria-label={`Cabut akses ${member.display_name || member.email || "anggota"}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </>
                    ) : (
                      <Badge variant="outline" className={`sidra-text-2xs h-5 px-1.5 font-medium ${cfg.color}`}>
                        {cfg.label}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDestructiveDialog
        open={Boolean(pendingRemoveMember)}
        onOpenChange={(next) => {
          if (!next) setPendingRemoveMember(null);
        }}
        title="Cabut Akses Kolaborator?"
        description={`Anggota "${pendingRemoveMember?.label ?? ""}" tidak lagi memiliki akses ke vault "${vaultName}".`}
        confirmLabel="Ya, Cabut Akses"
        onConfirm={async () => {
          if (pendingRemoveMember) {
            await handleRemoveMember(pendingRemoveMember.userId);
            setPendingRemoveMember(null);
          }
        }}
      />
    </div>
  );
};
