import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Cloud,
  CloudOff,
  Database,
  Download,
  FolderPlus,
  History,
  LayoutGrid,
  List,
  LogOut,
  MoreVertical,
  Pencil,
  Pin,
  Plus,
  Search,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/global/ui/select";
import { cn } from "@/global/utils";
import { useTranslation } from "@/global/i18n";
import {
  LOCATION_META,
  type BackupSnapshot,
  type VaultEntry,
} from "@/domains/settings/shared/hooks/useSettingsVaultController";
import type { VaultMemberRole } from "@/types/collaboration";

const PINNED_STORAGE_KEY = "sidra-pinned-vault-ids";

function loadPinnedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(PINNED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export interface VaultPortfolioGridProps {
  id?: string;
  vaults: VaultEntry[];
  activeVaultId: string | null;
  vaultFilter: "mine" | "shared";
  onVaultFilterChange: (filter: "mine" | "shared") => void;
  vaultRoles: Record<string, VaultMemberRole | "owner" | "none">;
  backups: Record<string, BackupSnapshot[]>;
  isAuthenticated: boolean;
  onOpenNewVaultSelector: () => void;
  onSelectVault: (vaultId: string) => void;
  onDeleteVault: (vaultId: string) => void;
  onLeaveVault: (vaultId: string) => void;
  onRenameVault: (vaultId: string, newName: string) => void;
  onCloudSyncChange: (vaultId: string, enabled: boolean) => void;
  onAttachFolder: (vaultId: string) => void;
  onOpenBackups: (vaultId: string) => void;
  onExportVault: (vaultId: string) => void;
}

export function VaultPortfolioGrid({
  id = "vault-switcher-crud",
  vaults,
  activeVaultId,
  vaultFilter,
  onVaultFilterChange,
  vaultRoles,
  backups,
  isAuthenticated,
  onOpenNewVaultSelector,
  onSelectVault,
  onDeleteVault,
  onLeaveVault,
  onRenameVault,
  onCloudSyncChange,
  onAttachFolder,
  onOpenBackups,
  onExportVault,
}: VaultPortfolioGridProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<"recent" | "name" | "notes">("recent");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadPinnedIds());
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  useEffect(() => {
    try {
      window.localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedIds));
    } catch {
      // ignore storage quota errors
    }
  }, [pinnedIds]);

  const togglePin = (vaultId: string) => {
    setPinnedIds((prev) => (prev.includes(vaultId) ? prev.filter((x) => x !== vaultId) : [vaultId, ...prev]));
  };

  const visibleVaults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? vaults.filter((v) => v.name.toLowerCase().includes(q)) : vaults;
    return [...list].sort((a, b) => {
      const aPin = pinnedIds.includes(a.id) ? 1 : 0;
      const bPin = pinnedIds.includes(b.id) ? 1 : 0;
      if (aPin !== bPin) return bPin - aPin;
      if (sortMode === "name") return a.name.localeCompare(b.name);
      if (sortMode === "notes") return b.nodeCount - a.nodeCount;
      return b.lastModified - a.lastModified;
    });
  }, [pinnedIds, query, sortMode, vaults]);

  return (
    <section id={id} data-testid="vault-portfolio-grid" className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="inline-flex h-8 items-center p-0.5 rounded-lg border border-border bg-muted/40 self-start">
          <button
            type="button"
            data-vault-filter="mine"
            onClick={() => onVaultFilterChange("mine")}
            className={cn("h-full px-3 text-xs rounded-md font-medium transition-colors", vaultFilter === "mine" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}
          >
            {t("settings.vaultOverview.filterMine")}
          </button>
          <button
            type="button"
            data-vault-filter="shared"
            onClick={() => onVaultFilterChange("shared")}
            className={cn("h-full px-3 text-xs rounded-md font-medium transition-colors inline-flex items-center gap-1", vaultFilter === "shared" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}
          >
            <Users className="h-3 w-3" />
            {t("settings.vaultOverview.filterShared")}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-48 sm:flex-initial">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("settings.vaultOverview.searchPlaceholder")}
              aria-label={t("settings.vaultOverview.searchPlaceholder")}
              className="pl-8 h-8 text-xs"
            />
          </div>

          <Select value={sortMode} onValueChange={(v) => setSortMode(v as "recent" | "name" | "notes")}>
            <SelectTrigger aria-label="Sort vaults" className="h-8 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">{t("settings.vaultOverview.sortRecent")}</SelectItem>
              <SelectItem value="name">{t("settings.vaultOverview.sortName")}</SelectItem>
              <SelectItem value="notes">{t("settings.vaultOverview.sortNotes")}</SelectItem>
            </SelectContent>
          </Select>

          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            <Button type="button" size="icon-sm" variant={viewLayout === "grid" ? "secondary" : "ghost"} onClick={() => setViewLayout("grid")} aria-label="Grid layout" className="h-7 w-7">
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
            <Button type="button" size="icon-sm" variant={viewLayout === "list" ? "secondary" : "ghost"} onClick={() => setViewLayout("list")} aria-label="List layout" className="h-7 w-7">
              <List className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Button type="button" size="sm" onClick={onOpenNewVaultSelector} className="h-8 px-3 text-xs gap-1.5">
            <Plus className="h-3.5 w-3.5" /> New Vault
          </Button>
        </div>
      </div>

      {visibleVaults.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center bg-muted/10 space-y-2">
          <Database className="mx-auto h-7 w-7 text-muted-foreground" />
          <p className="text-xs font-medium text-foreground">
            {query ? "No matching vaults for current search." : vaultFilter === "shared" ? "No shared vaults found." : "No vaults in this workspace yet."}
          </p>
        </div>
      ) : (
        <div className={cn(viewLayout === "grid" ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5" : "flex flex-col gap-2.5")} data-portfolio-layout={viewLayout}>
          {visibleVaults.map((vault) => {
            const isActive = vault.id === activeVaultId;
            const role = vaultRoles[vault.id] || "owner";
            const isPinned = pinnedIds.includes(vault.id);
            const orphans = vault.stats?.orphanedNodes ?? 0;
            const linkedPct = vault.nodeCount > 0 ? Math.max(0, Math.min(100, Math.round(((vault.nodeCount - orphans) / vault.nodeCount) * 100))) : 100;
            const locMeta = LOCATION_META[vault.location];
            const LocIcon = locMeta?.icon || Database;

            return (
              <div
                key={vault.id}
                data-portfolio-vault-id={vault.id}
                className={cn(
                  "rounded-xl border bg-card/85 p-3.5 transition-all flex flex-col justify-between gap-3",
                  isActive ? "border-primary/70 ring-1 ring-primary/30" : "border-border/80 hover:border-primary/40",
                  viewLayout === "list" && "sm:flex-row sm:items-center",
                )}
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="rounded-lg bg-primary/10 p-1.5 text-primary shrink-0">
                        <LocIcon className="h-3.5 w-3.5" />
                      </div>
                      {renamingId === vault.id ? (
                        <div className="flex items-center gap-1 flex-1 min-w-0">
                          <Input value={renameDraft} onChange={(e) => setRenameDraft(e.target.value)} className="h-7 text-xs" autoFocus />
                          <Button type="button" size="icon-sm" variant="ghost" onClick={() => { if (renameDraft.trim()) onRenameVault(vault.id, renameDraft.trim()); setRenamingId(null); }} className="h-7 w-7"><Check className="h-3.5 w-3.5 text-success" /></Button>
                          <Button type="button" size="icon-sm" variant="ghost" onClick={() => setRenamingId(null)} className="h-7 w-7"><X className="h-3.5 w-3.5" /></Button>
                        </div>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-foreground truncate">{vault.name}</p>
                          <p className="sidra-text-2xs text-muted-foreground">{locMeta?.label ?? vault.location} · {backups[vault.id]?.length ?? 0} checkpoints</p>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button type="button" size="icon-sm" variant="ghost" onClick={() => togglePin(vault.id)} aria-label="Pin vault" className={cn("h-7 w-7", isPinned && "text-primary")}>
                        <Pin className="h-3 w-3" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" size="icon-sm" variant="ghost" aria-label={`Actions for ${vault.name}`} className="h-7 w-7">
                            <MoreVertical className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44 text-xs">
                          <DropdownMenuItem onClick={() => { setRenamingId(vault.id); setRenameDraft(vault.name); }}><Pencil className="mr-2 h-3.5 w-3.5" /> Rename</DropdownMenuItem>
                          {isAuthenticated && (
                            <DropdownMenuItem onClick={() => onCloudSyncChange(vault.id, !vault.cloudSync)}>
                              {vault.cloudSync ? <CloudOff className="mr-2 h-3.5 w-3.5" /> : <Cloud className="mr-2 h-3.5 w-3.5" />}
                              {vault.cloudSync ? "Disable Cloud Sync" : "Enable Cloud Sync"}
                            </DropdownMenuItem>
                          )}
                          {vault.location === "cloud" && (
                            <DropdownMenuItem onClick={() => onAttachFolder(vault.id)}><FolderPlus className="mr-2 h-3.5 w-3.5" /> Attach Local Folder</DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={() => onOpenBackups(vault.id)}><History className="mr-2 h-3.5 w-3.5" /> Backups &amp; Restore</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onExportVault(vault.id)}><Download className="mr-2 h-3.5 w-3.5" /> Export Backup</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {role === "owner" ? (
                            <DropdownMenuItem onClick={() => onDeleteVault(vault.id)} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-3.5 w-3.5" /> Delete Vault</DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => onLeaveVault(vault.id)} className="text-warning focus:text-warning"><LogOut className="mr-2 h-3.5 w-3.5" /> Leave Vault</DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isActive && <Badge variant="success" className="sidra-text-2xs">Active</Badge>}
                    {vault.cloudSync && <Badge variant="info" className="sidra-text-2xs">Cloud Sync</Badge>}
                    <Badge variant="outline" className="sidra-text-2xs tabular-nums">{vault.nodeCount} notes · {vault.linkCount} links</Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between sidra-text-2xs text-muted-foreground"><span>Linked coverage</span><span>{linkedPct}%</span></div>
                    <Progress value={linkedPct} className="h-1" />
                  </div>
                </div>

                {!isActive && (
                  <Button type="button" size="sm" variant="outline" onClick={() => onSelectVault(vault.id)} className="h-7 px-3 text-xs shrink-0">
                    Open Vault
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
