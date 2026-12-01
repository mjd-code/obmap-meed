import { useState, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  Check,
  Cloud,
  Download,
  FolderLock,
  FolderPlus,
  Globe,
  HardDrive,
  History,
  Link2,
  LogOut,
  MoreVertical,
  Network,
  Pencil,
  PenTool,
  Pin,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/global/ui/dropdown-menu";
import { Input } from "@/global/ui/input";
import { Progress } from "@/global/ui/progress";
import { cn } from "@/global/utils";
import type { DashboardPortfolioVaultItem } from "@/domains/dashboard/shared/utils/dashboardVaultMerge";
import { VaultValidationService } from "@/domains/vault/shared/api/VaultValidationService";
import type { CommunityStorageOrigin } from "@/global/types/domainContracts";

const ORIGIN_META: Record<
  CommunityStorageOrigin,
  { label: string; variant: "success" | "info" | "warning" | "secondary" }
> = {
  public_listed: { label: "Publik", variant: "success" },
  public_unlisted: { label: "Unlisted", variant: "info" },
  shared: { label: "Shared Tim", variant: "info" },
  cloud_private: { label: "Cloud Privat", variant: "secondary" },
  local_folder: { label: "Folder Lokal", variant: "warning" },
  indexed_db: { label: "Lokal Browser", variant: "warning" },
};

interface DashboardVaultCardProps {
  vault: DashboardPortfolioVaultItem;
  layout: "grid" | "list";
  isPinned: boolean;
  onTogglePin: (vaultId: string) => void;
  onOpenEditor: (vaultId: string) => void;
  onOpenReader?: (vaultSlug: string) => void;
  onRename: (vaultId: string, nextName: string) => Promise<void> | void;
  onToggleCloudSync: (vaultId: string, enabled: boolean) => void;
  onAttachFolder: (vaultId: string) => void;
  onOpenBackups: (vaultId: string) => void;
  onOpenExport: (vaultId: string) => void;
  onRequestConfirm: (action: { kind: "delete" | "leave"; vaultId: string; vaultName: string }) => void;
}

/**
 * Symmetrical portfolio vault card with live connectivity meter, inline rename,
 * pin-to-highlights toggle, direct editor launch, and Radix action menu.
 */
export function DashboardVaultCard({
  vault,
  layout,
  isPinned,
  onTogglePin,
  onOpenEditor,
  onOpenReader,
  onRename,
  onToggleCloudSync,
  onAttachFolder,
  onOpenBackups,
  onOpenExport,
  onRequestConfirm,
}: DashboardVaultCardProps) {
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(vault.name);

  useEffect(() => {
    if (!renaming) setDraftName(vault.name);
  }, [vault.name, renaming]);

  const formatValidation = VaultValidationService.validateFormat(draftName);
  const canSaveRename = formatValidation.valid && draftName.trim() !== vault.name;
  const originInfo = ORIGIN_META[vault.origin];
  const isOwner = vault.role === "owner" || vault.role === "superadmin" || !vault.role;
  const isCollaborator = !isOwner && vault.role !== "none";
  const isPublic = vault.origin === "public_listed" || vault.origin === "public_unlisted";
  const connectivityPct =
    vault.notesCount > 0
      ? Math.max(0, Math.min(100, Math.round(((vault.notesCount - vault.orphanedNodes) / vault.notesCount) * 100)))
      : 100;

  const commitRename = async () => {
    if (!canSaveRename) {
      setRenaming(false);
      return;
    }
    await onRename(vault.id, draftName.trim());
    setRenaming(false);
  };

  return (
    <div
      data-dashboard-vault-id={vault.id}
      className={cn(
        "relative flex flex-col justify-between rounded-2xl border bg-card/85 p-4 transition-all",
        vault.isActive ? "border-primary/70 ring-1 ring-primary/35" : "border-border/80 hover:border-primary/40",
        layout === "list" && "sm:flex-row sm:items-center sm:gap-4",
      )}
    >
      {vault.isActive && (
        <div className="absolute top-0 inset-x-0 h-0.5 rounded-t-2xl bg-gradient-to-r from-primary via-accent to-primary" />
      )}

      <div className="space-y-3 flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
              {vault.location === "folder" ? (
                <HardDrive className="h-4 w-4" />
              ) : vault.origin === "shared" ? (
                <Users className="h-4 w-4" />
              ) : vault.origin === "indexed_db" ? (
                <FolderLock className="h-4 w-4" />
              ) : (
                <Cloud className="h-4 w-4" />
              )}
            </div>

            {renaming ? (
              <div className="flex items-center gap-1 flex-1 min-w-0">
                <Input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void commitRename();
                    if (e.key === "Escape") setRenaming(false);
                  }}
                  aria-label="Ubah nama vault"
                  className="h-8 text-xs flex-1"
                  autoFocus
                />
                <Button type="button" size="icon-sm" disabled={!canSaveRename} onClick={() => void commitRename()} aria-label="Simpan nama vault">
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" onClick={() => setRenaming(false)} aria-label="Batal ubah nama">
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-foreground truncate">{vault.name}</h3>
                <p className="sidra-text-2xs text-muted-foreground truncate">{vault.description}</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onTogglePin(vault.id)}
              aria-label={isPinned ? `Lepas pin ${vault.name}` : `Sematkan ${vault.name} ke sorotan`}
              className={cn("h-8 w-8 rounded-full", isPinned ? "text-primary bg-primary/10" : "text-muted-foreground")}
            >
              <Pin className="h-3.5 w-3.5" />
            </Button>

            {vault.isHydratedLocally && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon-sm" className="h-8 w-8 rounded-full" aria-label={`Aksi untuk vault ${vault.name}`}>
                    <MoreVertical className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {isOwner && (
                    <DropdownMenuItem onClick={() => setRenaming(true)}>
                      <Pencil className="h-3.5 w-3.5 mr-2" /> Ganti Nama
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => onOpenBackups(vault.id)}>
                    <History className="h-3.5 w-3.5 mr-2" /> Cadangan ({vault.backupCount})
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onAttachFolder(vault.id)}>
                    <FolderPlus className="h-3.5 w-3.5 mr-2" /> Kaitkan Folder Lokal
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onOpenExport(vault.id)}>
                    <Download className="h-3.5 w-3.5 mr-2" /> Ekspor ke Folder
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onToggleCloudSync(vault.id, !vault.cloudSync)}>
                    <Globe className="h-3.5 w-3.5 mr-2" /> {vault.cloudSync ? "Matikan Cloud Sync" : "Aktifkan Cloud Sync"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {isCollaborator ? (
                    <DropdownMenuItem onClick={() => onRequestConfirm({ kind: "leave", vaultId: vault.id, vaultName: vault.name })} className="text-warning focus:text-warning">
                      <LogOut className="h-3.5 w-3.5 mr-2" /> Keluar dari Vault
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onClick={() => onRequestConfirm({ kind: "delete", vaultId: vault.id, vaultName: vault.name })} className="text-destructive focus:text-destructive">
                      <Trash2 className="h-3.5 w-3.5 mr-2" /> Hapus Vault
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={originInfo.variant} className="sidra-text-2xs">{originInfo.label}</Badge>
          <Badge variant="outline" className="sidra-text-2xs capitalize">Mode: {vault.primaryMode}</Badge>
          {vault.isActive && <Badge variant="info" className="sidra-text-2xs">Aktif</Badge>}
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 sidra-text-2xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <Network className="h-3 w-3 text-primary" /> {vault.notesCount} catatan
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <Link2 className="h-3 w-3 text-info" /> {vault.linkCount} tautan
              </span>
              <span>YAML {vault.yamlScore}%</span>
            </div>
            <span>
              {vault.updatedAtLabel ?? formatDistanceToNow(vault.lastModified, { addSuffix: true, locale: idLocale })}
            </span>
          </div>
          <Progress value={connectivityPct} className="h-1" aria-label={`Konektivitas catatan ${connectivityPct}%`} />
        </div>
      </div>

      <div className={cn("flex items-center gap-2 pt-3 border-t border-border/50", layout === "list" && "sm:border-t-0 sm:pt-0 sm:shrink-0")}>
        {isPublic && onOpenReader && (
          <Button type="button" variant="ghost" size="sm" className="h-8 rounded-full text-xs" onClick={() => onOpenReader(vault.slug)}>
            Buka Reader
          </Button>
        )}
        <Button type="button" size="sm" variant={vault.isActive ? "default" : "outline"} className="h-8 rounded-full text-xs gap-1.5 ml-auto" onClick={() => onOpenEditor(vault.id)}>
          <PenTool className="h-3.5 w-3.5" /> Buka di Editor
        </Button>
      </div>
    </div>
  );
}
