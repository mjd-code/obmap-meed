import { useEffect, useState } from "react";
import { Cloud, FolderOpen, HardDrive, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Checkbox } from "@/global/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/global/ui/dialog";
import { Input } from "@/global/ui/input";
import { Label } from "@/global/ui/label";
import { cn } from "@/global/utils";
import type { CreatePresetVaultInput } from "@/domains/dashboard/shared/hooks/useDashboardVaultController";
import { CORE_DASHBOARD_PRESETS } from "@/domains/dashboard/shared/utils/presetVaultStarterMeta";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { supportsFolderPicker } from "@/domains/vault/shared/api/repositoryCapabilities";
import { VaultValidationService } from "@/domains/vault/shared/api/VaultValidationService";

interface DashboardQuickCreatePresetDialogProps {
  presetId: string | null;
  isAuthenticated: boolean;
  vaultCount?: number;
  onOpenChange: (open: boolean) => void;
  onCreateVault: (input: CreatePresetVaultInput) => Promise<boolean>;
  onOpenExistingFolder: () => Promise<boolean>;
}

/**
 * `< 90s` Vault Creator Dialog wired to Core Presets (`Atlas`, `Studio`, `Academy`,
 * `Freeform`) that writes `.sidra/config.json` v3 and optional starter notes immediately.
 */
export function DashboardQuickCreatePresetDialog({
  presetId,
  isAuthenticated,
  vaultCount = 0,
  onOpenChange,
  onCreateVault,
  onOpenExistingFolder,
}: DashboardQuickCreatePresetDialogProps) {
  const offerSetupPref = useUserPreferencesStore((s) => s.preferences.offerWorkspaceSetupOnNewVault);
  const [selectedPreset, setSelectedPreset] = useState(presetId ?? "core-atlas");
  const [vaultName, setVaultName] = useState("Atlas Riset");
  const [nameTouched, setNameTouched] = useState(false);
  const [storageKind, setStorageKind] = useState<"cloud" | "folder">("cloud");
  const [cloudSync, setCloudSync] = useState(true);
  const [includeStarterNotes, setIncludeStarterNotes] = useState(true);
  const [launchWorkspaceSetup, setLaunchWorkspaceSetup] = useState(offerSetupPref && vaultCount <= 1);
  const [busy, setBusy] = useState(false);

  const canPickFolder = supportsFolderPicker();

  useEffect(() => {
    if (!presetId) return;
    setSelectedPreset(presetId);
    const meta = CORE_DASHBOARD_PRESETS.find((p) => p.preset.id === presetId);
    setVaultName(meta?.starterVaultName ?? "Vault Baru");
    setNameTouched(false);
    setStorageKind("cloud");
    setCloudSync(true);
    setIncludeStarterNotes(true);
    setLaunchWorkspaceSetup(offerSetupPref && vaultCount <= 1);
  }, [offerSetupPref, presetId, vaultCount]);

  const activeMeta =
    CORE_DASHBOARD_PRESETS.find((p) => p.preset.id === selectedPreset) ?? CORE_DASHBOARD_PRESETS[0];
  const validation = VaultValidationService.validateFormat(vaultName);

  const handleSelectPreset = (nextId: string) => {
    setSelectedPreset(nextId);
    if (!nameTouched) {
      const meta = CORE_DASHBOARD_PRESETS.find((p) => p.preset.id === nextId);
      if (meta) setVaultName(meta.starterVaultName);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.valid || busy) return;
    setBusy(true);
    try {
      await onCreateVault({
        name: vaultName.trim(),
        presetId: selectedPreset,
        storageKind,
        cloudSync,
        includeStarterNotes,
        launchWorkspaceSetup,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(presetId)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-w-[calc(100vw-2rem)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" /> Mulai Vault Baru (&lt; 90 Detik)
          </DialogTitle>
          <DialogDescription className="text-xs">
            Pilih Core Preset agar `.sidra/config.json` dan skema catatan langsung siap pakai.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CORE_DASHBOARD_PRESETS.map(({ preset }) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={cn(
                  "rounded-xl border px-2.5 py-2 text-left transition-colors",
                  selectedPreset === preset.id
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <p className="text-xs font-semibold">{preset.name}</p>
                <p className="sidra-text-2xs truncate capitalize">{preset.configPatch.defaultView}</p>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/25 p-3 space-y-1.5">
            <p className="text-xs text-foreground">{activeMeta.preset.description}</p>
            <div className="flex flex-wrap gap-1">
              {(activeMeta.preset.configPatch.requiredYaml ?? []).map((key) => (
                <Badge key={key} variant="outline" className="sidra-text-2xs font-mono">
                  {key}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-preset-vault-name" className="text-xs">Nama Vault</Label>
            <Input
              id="quick-preset-vault-name"
              value={vaultName}
              onChange={(e) => {
                setNameTouched(true);
                setVaultName(e.target.value);
              }}
              placeholder="Contoh: Catatan Riset"
              aria-invalid={!validation.valid}
              className="h-9 text-xs"
            />
            {!validation.valid && (
              <p className="sidra-text-2xs text-destructive">{validation.reason}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setStorageKind("cloud")}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors space-y-1",
                storageKind === "cloud" ? "border-primary bg-primary/10" : "border-border bg-card",
              )}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Cloud className="h-4 w-4 text-info" /> Cloud / Browser
              </div>
              <p className="sidra-text-2xs text-muted-foreground">
                {isAuthenticated ? "Langsung tersinkron ke akun Anda." : "Tersimpan luring di IndexedDB browser."}
              </p>
            </button>

            <button
              type="button"
              disabled={!canPickFolder}
              onClick={() => setStorageKind("folder")}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors space-y-1 disabled:opacity-50",
                storageKind === "folder" ? "border-primary bg-primary/10" : "border-border bg-card",
              )}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <HardDrive className="h-4 w-4 text-warning" /> Folder Lokal (.md)
              </div>
              <p className="sidra-text-2xs text-muted-foreground">
                {canPickFolder ? "Berkas .md nyata di disk Anda." : "Gunakan Chrome/Edge desktop."}
              </p>
            </button>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2">
              <Checkbox
                id="preset-starter-notes"
                checked={includeStarterNotes}
                onCheckedChange={(v) => setIncludeStarterNotes(v === true)}
              />
              <Label htmlFor="preset-starter-notes" className="text-xs font-normal cursor-pointer">
                Sertakan 3 catatan pemula bertautan otomatis (siap pakai)
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="preset-launch-workspace-setup"
                checked={launchWorkspaceSetup}
                onCheckedChange={(v) => setLaunchWorkspaceSetup(v === true)}
              />
              <Label htmlFor="preset-launch-workspace-setup" className="text-xs font-normal cursor-pointer">
                Sesuaikan dengan Workspace Setup interaktif setelah selesai
              </Label>
            </div>
            {isAuthenticated && storageKind === "folder" && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="preset-cloud-mirror"
                  checked={cloudSync}
                  onCheckedChange={(v) => setCloudSync(v === true)}
                />
                <Label htmlFor="preset-cloud-mirror" className="text-xs font-normal cursor-pointer">
                  Cerminkan otomatis ke Cloud Sync
                </Label>
              </div>
            )}
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
            {canPickFolder ? (
              <Button type="button" variant="ghost" size="sm" className="h-8 text-xs gap-1.5" onClick={() => void onOpenExistingFolder()}>
                <FolderOpen className="h-3.5 w-3.5" /> Buka Folder Eksisting
              </Button>
            ) : <span />}
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={!validation.valid || busy} className="h-8 text-xs gap-1.5">
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Buat &amp; Buka di Editor
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
