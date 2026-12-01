import { useEffect, useState } from "react";
import { Check, Cloud, Database, Download, History, Laptop, Pencil, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { applyPresetToManifest, BUILT_IN_PRESETS } from "@/domains/settings/shared/utils/presetCatalog";
import { importVaultManifestJson } from "@/domains/settings/shared/utils/configPortabilityService";
import { LOCATION_META, type VaultEntry } from "@/domains/settings/shared/hooks/useSettingsVaultController";

const MODE_OPTIONS = [
  { id: "freeform", label: "Freeform", presetId: "core-freeform" },
  { id: "atlas", label: "Atlas", presetId: "core-atlas" },
  { id: "studio", label: "Studio", presetId: "core-studio" },
  { id: "academy", label: "Study", presetId: "core-academy" },
] as const;

export interface ActiveVaultHeroCardProps {
  activeVault: VaultEntry | null;
  backupsCount: number;
  onRenameVault: (vaultId: string, nextName: string) => Promise<void> | void;
  onSaveCheckpoint: () => void;
  onOpenExport: () => void;
  onOpenShare: () => void;
}

export function ActiveVaultHeroCard({
  activeVault,
  backupsCount,
  onRenameVault,
  onSaveCheckpoint,
  onOpenExport,
  onOpenShare,
}: ActiveVaultHeroCardProps) {
  const { t } = useTranslation();
  const manifest = useSidraConfigStore((s) => s.manifest);
  const config = useSidraConfigStore((s) => s.config);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(activeVault?.name ?? "");

  useEffect(() => {
    if (!renaming) setDraftName(activeVault?.name ?? "");
  }, [activeVault?.name, renaming]);

  const folders = activeVault?.stats?.folderCount ?? 0;
  const files = activeVault?.stats?.fileCount ?? activeVault?.nodeCount ?? 0;
  const orphans = activeVault?.stats?.orphanedNodes ?? 0;
  const linkedPct = files > 0 ? Math.max(0, Math.min(100, Math.round(((files - orphans) / files) * 100))) : 100;
  const activeMode = manifest.mode.primary_mode === "study" ? "academy" : manifest.mode.primary_mode;
  const driverIcon = activeVault?.location === "cloud" ? Cloud : activeVault?.location === "folder" ? Laptop : Database;
  const DriverIcon = driverIcon;

  const handleModeSwitch = async (presetId: string, label: string) => {
    const preset = BUILT_IN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextManifest = applyPresetToManifest(manifest, preset);
    const res = await importVaultManifestJson(JSON.stringify(nextManifest, null, 2));
    if (res.ok) toast.success(`Workspace Mode switched to ${label}`);
    else if (res.ok === false) toast.error(res.error);
  };

  const commitRename = async () => {
    if (!activeVault || !draftName.trim()) {
      setRenaming(false);
      return;
    }
    await onRenameVault(activeVault.id, draftName.trim());
    setRenaming(false);
  };

  return (
    <section data-testid="active-vault-hero-card" className="space-y-3">
      <div className="rounded-xl border border-primary/30 bg-card/80 p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="rounded-xl bg-primary/12 p-2.5 text-primary shrink-0">
              <DriverIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              {renaming ? (
                <div className="flex items-center gap-1.5">
                  <Input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    aria-label="Rename active vault"
                    className="h-7 text-xs w-48"
                    autoFocus
                  />
                  <Button type="button" size="icon-sm" variant="ghost" onClick={() => void commitRename()} className="h-7 w-7">
                    <Check className="h-3.5 w-3.5 text-success" />
                  </Button>
                  <Button type="button" size="icon-sm" variant="ghost" onClick={() => setRenaming(false)} className="h-7 w-7">
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground truncate">
                    {activeVault ? activeVault.name : "No Active Vault"}
                  </h3>
                  {activeVault && (
                    <Button type="button" size="icon-sm" variant="ghost" aria-label="Rename vault" onClick={() => setRenaming(true)} className="h-6 w-6">
                      <Pencil className="h-3 w-3 text-muted-foreground" />
                    </Button>
                  )}
                  <Badge variant="outline" className="sidra-text-2xs">
                    {activeVault ? LOCATION_META[activeVault.location]?.label : "Local"}
                  </Badge>
                  <Badge variant={config.publishing.visibility === "private" ? "secondary" : "success"} className="sidra-text-2xs capitalize">
                    {config.publishing.visibility.replace("_", " ")}
                  </Badge>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <span className="sidra-text-2xs text-muted-foreground mr-1">Workspace Mode:</span>
                {MODE_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-hero-mode={m.id}
                    onClick={() => void handleModeSwitch(m.presetId, m.label)}
                    className={cn(
                      "rounded-md px-2 py-0.5 sidra-text-2xs font-medium border transition-colors",
                      activeMode === m.id
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <Button type="button" size="sm" variant="outline" data-testid="hero-share-btn" onClick={onOpenShare} className="h-8 px-2.5 text-xs gap-1.5">
              <Share2 className="h-3.5 w-3.5 text-primary" /> Share…
            </Button>
            <Button type="button" size="sm" variant="outline" data-testid="hero-checkpoint-btn" disabled={!activeVault} onClick={onSaveCheckpoint} className="h-8 px-2.5 text-xs gap-1.5">
              <History className="h-3.5 w-3.5" /> Save Checkpoint
            </Button>
            <Button type="button" size="sm" variant="outline" data-testid="hero-export-btn" disabled={!activeVault} onClick={onOpenExport} className="h-8 px-2.5 text-xs gap-1.5">
              <Download className="h-3.5 w-3.5" /> Export Backup
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5" data-testid="vault-health-strip">
        <div className="rounded-lg border border-border/80 bg-card/60 p-3">
          <p className="sidra-text-2xs text-muted-foreground">{t("settings.vaultOverview.healthStructure")}</p>
          <p className="text-xs font-semibold text-foreground mt-0.5 tabular-nums">{folders} folders · {files} notes</p>
        </div>
        <div className="rounded-lg border border-border/80 bg-card/60 p-3">
          <p className="sidra-text-2xs text-muted-foreground">{t("settings.vaultOverview.healthGraph")}</p>
          <p className="text-xs font-semibold text-foreground mt-0.5 tabular-nums">{linkedPct}% linked · {orphans} orphans</p>
        </div>
        <div className="rounded-lg border border-border/80 bg-card/60 p-3">
          <p className="sidra-text-2xs text-muted-foreground">{t("settings.vaultOverview.healthMetadata")}</p>
          <p className="text-xs font-mono text-foreground mt-0.5 truncate">{manifest.schema.default_template} · {manifest.schema.required_yaml.length} YAML</p>
        </div>
        <div className="rounded-lg border border-border/80 bg-card/60 p-3">
          <p className="sidra-text-2xs text-muted-foreground">{t("settings.vaultOverview.healthRecovery")}</p>
          <p className="text-xs font-semibold text-foreground mt-0.5 tabular-nums">{activeVault ? LOCATION_META[activeVault.location]?.label : "Local"} · {backupsCount} checkpoints</p>
        </div>
      </div>
    </section>
  );
}
