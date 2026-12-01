import { LayoutGrid, List, Plus, Search } from "lucide-react";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/global/ui/select";
import { cn } from "@/global/utils";
import type {
  DashboardVaultController,
  VaultScopeFilter,
  VaultSortMode,
} from "@/domains/dashboard/shared/hooks/useDashboardVaultController";
import { DashboardVaultCard } from "@/domains/dashboard/components/DashboardVaultCard";

const SCOPE_OPTIONS: readonly { id: VaultScopeFilter; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "public", label: "Publik" },
  { id: "shared", label: "Shared" },
  { id: "private_local", label: "Pribadi & Lokal" },
];

interface DashboardVaultPortfolioPanelProps {
  ctrl: DashboardVaultController;
  pinnedVaultIds: readonly string[];
  onTogglePin: (vaultId: string) => void;
  onOpenReader?: (vaultSlug: string) => void;
}

/**
 * Tab 2 (`Vaults`) Owner Portfolio Panel combining Public, Shared, and Personal/Local
 * vaults behind one searchable, filterable, symmetrical launchpad.
 */
export function DashboardVaultPortfolioPanel({
  ctrl,
  pinnedVaultIds,
  onTogglePin,
  onOpenReader,
}: DashboardVaultPortfolioPanelProps) {
  const scopeCounts: Record<VaultScopeFilter, number> = {
    all: ctrl.portfolioVaults.length,
    public: ctrl.portfolioVaults.filter((v) => v.origin === "public_listed" || v.origin === "public_unlisted").length,
    shared: ctrl.portfolioVaults.filter((v) => v.origin === "shared").length,
    private_local: ctrl.portfolioVaults.filter(
      (v) => v.origin !== "public_listed" && v.origin !== "public_unlisted" && v.origin !== "shared",
    ).length,
  };

  return (
    <div data-testid="dashboard-vault-portfolio" className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-border/80 bg-card p-1 overflow-x-auto no-scrollbar max-w-full">
          {SCOPE_OPTIONS.map((opt) => {
            const active = ctrl.scopeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-vault-scope={opt.id}
                onClick={() => ctrl.setScopeFilter(opt.id)}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors inline-flex items-center gap-1.5",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{opt.label}</span>
                <span className={cn("sidra-text-2xs tabular-nums", active ? "text-primary-foreground/85" : "text-muted-foreground")}>
                  {scopeCounts[opt.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52 sm:flex-initial">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              value={ctrl.vaultQuery}
              onChange={(e) => ctrl.setVaultQuery(e.target.value)}
              placeholder="Cari nama vault..."
              aria-label="Cari vault"
              className="pl-8 h-8 text-xs"
            />
          </div>

          <Select value={ctrl.sortMode} onValueChange={(v) => ctrl.setSortMode(v as VaultSortMode)}>
            <SelectTrigger aria-label="Urutkan vault" className="h-8 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Terbaru Diubah</SelectItem>
              <SelectItem value="name">Nama (A–Z)</SelectItem>
              <SelectItem value="notes">Terbanyak Catatan</SelectItem>
            </SelectContent>
          </Select>

          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            <Button
              type="button"
              variant={ctrl.viewLayout === "grid" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="Tampilan Grid"
              aria-pressed={ctrl.viewLayout === "grid"}
              className="h-7 w-7"
              onClick={() => ctrl.setViewLayout("grid")}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={ctrl.viewLayout === "list" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="Tampilan Daftar"
              aria-pressed={ctrl.viewLayout === "list"}
              className="h-7 w-7"
              onClick={() => ctrl.setViewLayout("list")}
            >
              <List className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            className="h-8 rounded-full gap-1.5 text-xs"
            onClick={() => ctrl.setCreatePresetId("core-atlas")}
          >
            <Plus className="h-3.5 w-3.5" /> Vault Baru
          </Button>
        </div>
      </div>

      {ctrl.filteredVaults.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center space-y-3">
          <p className="text-sm font-medium text-foreground">
            {ctrl.vaultQuery || ctrl.scopeFilter !== "all"
              ? "Tidak ada vault yang cocok dengan filter saat ini."
              : "Belum ada vault di ruang pengetahuan Anda."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(ctrl.vaultQuery || ctrl.scopeFilter !== "all") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  ctrl.setVaultQuery("");
                  ctrl.setScopeFilter("all");
                }}
              >
                Reset Filter
              </Button>
            )}
            <Button type="button" size="sm" onClick={() => ctrl.setCreatePresetId("core-atlas")}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Buat Vault Pertama
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "grid gap-4",
            ctrl.viewLayout === "grid" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1",
          )}
        >
          {ctrl.filteredVaults.map((v) => (
            <DashboardVaultCard
              key={v.id}
              vault={v}
              layout={ctrl.viewLayout}
              isPinned={pinnedVaultIds.includes(v.id)}
              onTogglePin={onTogglePin}
              onOpenEditor={(id) => void ctrl.handleOpenVaultInEditor(id)}
              onOpenReader={onOpenReader}
              onRename={ctrl.handleRenameVault}
              onToggleCloudSync={(id, en) => void ctrl.handleCloudSyncChange(id, en)}
              onAttachFolder={(id) => void ctrl.handleAttachFolder(id)}
              onOpenBackups={ctrl.setBackupVaultId}
              onOpenExport={ctrl.setExportVaultId}
              onRequestConfirm={ctrl.setPendingConfirm}
            />
          ))}
        </div>
      )}
    </div>
  );
}
