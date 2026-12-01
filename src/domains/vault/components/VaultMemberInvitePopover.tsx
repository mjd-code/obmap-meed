import React from "react";
import { UserPlus, Loader2, Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/global/ui/avatar";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/global/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/global/ui/select";
import { VAULT_MEMBER_ROLE_CONFIG } from "@/domains/vault/shared/hooks/useVaultMemberController";
import type { VaultMemberRole } from "@/types/collaboration";

export interface SuggestedMemberCandidate {
  id: string;
  display_name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
}

interface VaultMemberInvitePopoverProps {
  vaultName: string;
  invitableRoles: readonly VaultMemberRole[];
  searchBoxRef: React.RefObject<HTMLDivElement>;
  searchQuery: string;
  suggestions: SuggestedMemberCandidate[];
  isSearching: boolean;
  showSuggestions: boolean;
  setShowSuggestions: (open: boolean) => void;
  selectedUser: SuggestedMemberCandidate | null;
  selectedRole: VaultMemberRole;
  setSelectedRole: (role: VaultMemberRole) => void;
  isSubmitting: boolean;
  onSearchChange: (val: string) => void;
  onSearchFocus: () => void;
  onSelectUser: (user: SuggestedMemberCandidate) => void;
  onInvite: () => void;
}

export const VaultMemberInvitePopover: React.FC<VaultMemberInvitePopoverProps> = ({
  vaultName,
  invitableRoles,
  searchBoxRef,
  searchQuery,
  suggestions,
  isSearching,
  showSuggestions,
  setShowSuggestions,
  selectedUser,
  selectedRole,
  setSelectedRole,
  isSubmitting,
  onSearchChange,
  onSearchFocus,
  onSelectUser,
  onInvite,
}) => {
  return (
    <div className="p-2.5 rounded-lg border border-border/70 bg-secondary/20 space-y-2">
      <div className="flex items-center gap-1.5 text-muted-foreground font-medium sidra-text-xs">
        <UserPlus className="w-3.5 h-3.5 text-primary" />
        <span>Undang Kolaborator ke {vaultName}</span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <Popover
          open={showSuggestions && (suggestions.length > 0 || (!isSearching && searchQuery.length >= 2))}
          onOpenChange={setShowSuggestions}
        >
          <div ref={searchBoxRef} className="relative flex-1">
            <PopoverAnchor asChild>
              <div className="relative">
                <Input
                  placeholder="Ketik Gmail atau User ID..."
                  aria-label="Cari Gmail atau User ID kolaborator"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onFocus={onSearchFocus}
                  className="h-8 text-xs pl-8 pr-7 bg-background"
                />
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                {isSearching && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground absolute right-2.5 top-2.5" />
                )}
              </div>
            </PopoverAnchor>

            <PopoverContent
              align="start"
              sideOffset={4}
              onOpenAutoFocus={(e) => e.preventDefault()}
              className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-1 z-[100]"
            >
              {suggestions.length > 0 ? (
                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {suggestions.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => onSelectUser(user)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-left hover:bg-muted text-xs transition-colors"
                    >
                      <Avatar className="w-5 h-5 shrink-0">
                        <AvatarImage src={user.avatar_url || ""} />
                        <AvatarFallback className="sidra-text-2xs">
                          {(user.display_name || user.email || "U").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground truncate">
                          {user.display_name || "Pengguna Terdaftar"}
                        </p>
                        <p className="sidra-text-2xs text-muted-foreground truncate">{user.email || user.id}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-2 text-center sidra-text-xs text-muted-foreground">
                  Tidak ada pengguna cocok ditemukan.
                </div>
              )}
            </PopoverContent>
          </div>
        </Popover>

        <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as VaultMemberRole)}>
          <SelectTrigger className="h-8 text-xs w-full sm:w-32 bg-background shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {invitableRoles.map((r) => {
              const cfg = VAULT_MEMBER_ROLE_CONFIG[r];
              const Icon = cfg.icon;
              return (
                <SelectItem key={r} value={r} className="text-xs">
                  <div className="flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{cfg.label}</span>
                  </div>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        <Button
          size="sm"
          onClick={onInvite}
          disabled={!selectedUser || isSubmitting}
          className="h-8 text-xs px-3 shrink-0 gap-1"
        >
          {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
          <span>Undang</span>
        </Button>
      </div>
    </div>
  );
};
