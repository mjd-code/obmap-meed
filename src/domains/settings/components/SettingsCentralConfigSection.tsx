import { Download, Layers } from "lucide-react";
import { toast } from "sonner";
import { PortableJsonConfigEditor } from "@/domains/settings/components/PortableJsonConfigEditor";
import { SettingsExtensionHostPanel } from "@/domains/settings/components/SettingsExtensionHostPanel";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  SCHEMA_V4_HELP_DOCS,
  validateAppConfigJson,
} from "@/domains/settings/shared/utils/configSchemaValidator";
import {
  combinedConfigBackupFileName,
  importVaultManifestJson,
  resetActiveVaultManifestOnly,
  serializeCombinedConfigBackup,
  serializeVaultManifestExport,
  vaultManifestExportFileName,
} from "@/domains/settings/shared/utils/configPortabilityService";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";

/** Vault Config & Extensions (`vault_advanced` — Scope B `.sidra/config.json` v4 + `@sidra/sdk` Host). */
export function SettingsCentralConfigSection() {
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const manifest = useSidraConfigStore((s) => s.manifest);
  const rawDraft = useSidraConfigStore((s) => s.rawDraft);
  const isRawDirty = useSidraConfigStore((s) => s.isRawDirty);
  const setRawDraft = useSidraConfigStore((s) => s.setRawDraft);
  const formatRawDraft = useSidraConfigStore((s) => s.formatRawDraft);
  const applyRawDraft = useSidraConfigStore((s) => s.applyRawDraft);
  const resetRawDraft = useSidraConfigStore((s) => s.resetRawDraft);
  const setSafeMode = useUserPreferencesStore((s) => s.setSafeMode);

  const validation = validateAppConfigJson(rawDraft);

  const handleExportVault = () => {
    const fileName = vaultManifestExportFileName(vaultName);
    const blob = new Blob([serializeVaultManifestExport()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${fileName}`);
  };

  const handleExportCombinedBackup = () => {
    const fileName = combinedConfigBackupFileName();
    const blob = new Blob([serializeCombinedConfigBackup()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Combined Config Backup (Scope A Personal + Scope B Vault)");
  };

  const handleImportText = async (raw: string) => {
    const res = await importVaultManifestJson(raw);
    if (res.ok) {
      toast.success(
        res.migratedFromV3
          ? "Migrated v3 config and applied Scope B Vault Manifest v4"
          : "Imported Scope B Vault Manifest v4",
      );
    } else if (res.ok === false) {
      toast.error(res.error);
    }
  };

  const handleScopedReset = async () => {
    await resetActiveVaultManifestOnly();
    toast.success("Active vault manifest reset to defaults (Personal preferences untouched)");
  };

  return (
    <div className="space-y-6">
      <PortableJsonConfigEditor
        scope="vault"
        actionsSectionId="config-status-actions"
        editorSectionId="raw-json-editor"
        title={<span className="font-mono">.sidra/config.json ({vaultName})</span>}
        description="Portable Vault Manifest Schema v4 (Scope B). Export, edit JSON, or reset this vault without overwriting Personal settings."
        editorTitle="Vault Manifest JSON Editor"
        editorDescription="Edit .sidra/config.json Schema v4 directly; personal appearance & hotkeys stay isolated in Scope A."
        ariaLabel="Raw .sidra/config.json Editor"
        schemaTag="@sidra/sdk · Schema v4"
        rawDraft={rawDraft}
        activeObject={manifest}
        isDirty={isRawDirty}
        validation={validation}
        summaryBlocks={SCHEMA_V4_HELP_DOCS}
        applyLabel="Terapkan ke Vault"
        resetScopeLabel="Reset Active Vault Only"
        onChangeDraft={setRawDraft}
        onFormat={formatRawDraft}
        onResetDraft={resetRawDraft}
        onApply={() => applyRawDraft()}
        onExport={handleExportVault}
        onImportText={handleImportText}
        onScopedReset={handleScopedReset}
      />

      <SettingsSectionCard
        id="schema-v4-help"
        icon={Layers}
        title="4-Scope Schema Architecture & Combined Config Backup"
        description="Scope A (Personal) and Scope B (.sidra/config.json) stay isolated. Optionally download a single combined bundle or toggle Extension Safe Mode."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCombinedBackup}
              className="h-7 gap-1 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Combined Config Backup
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSafeMode(false)}
              className="h-7 text-xs text-muted-foreground"
            >
              Restore Extensions
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {SCHEMA_V4_HELP_DOCS.map((topic) => (
            <div key={topic.block} className="rounded-lg border border-border/70 bg-background/60 p-3 space-y-1">
              <p className="text-xs font-semibold text-foreground">{topic.title}</p>
              <p className="sidra-text-2xs text-muted-foreground leading-relaxed">{topic.description}</p>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {topic.exampleKeys.map((k) => (
                  <Badge key={k} variant="outline" className="sidra-text-2xs font-mono px-1.5 py-0">
                    {k}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </SettingsSectionCard>

      <SettingsExtensionHostPanel subSettingId="vault_advanced" />
    </div>
  );
}
