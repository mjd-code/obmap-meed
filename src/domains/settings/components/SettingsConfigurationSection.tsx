/**
 * Configuration Scope & Backup panel — status, export/import, and reset across
 * the 4 Canonical Scopes (UserPreferencesStore + Vault Manifest v4, ADR-0026).
 */

import { useRef, useState } from "react";
import { Button } from "@/global/ui/button";
import { Badge } from "@/global/ui/badge";
import { toast } from "sonner";
import {
  Check,
  CloudOff,
  Download,
  Loader2,
  Lock,
  RotateCcw,
  TriangleAlert,
  Upload,
} from "lucide-react";
import {
  configExportFileName,
  serializeConfigExport,
  unifiedConfigEngine,
  useConfigSyncState,
  useUserPreferencesStore,
} from "@/domains/settings/shared/api/configIndex";
import { migrateConfigV3ToV4 } from "@/domains/settings/shared/utils/configMigratorV3ToV4";
import {
  buildDefaultVaultManifestV4,
  userPreferencesSchema,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import {
  resetActiveVaultManifestOnly,
  resetPersonalPreferencesOnly,
} from "@/domains/settings/shared/utils/configPortabilityService";
import { sidraAssetsDB } from "@/domains/vault/shared/api/SidraAssetsDB";

function statusLabel(status: string) {
  switch (status) {
    case "saving":
      return { text: "Saving…", icon: Loader2, spin: true };
    case "saved":
      return { text: "Saved", icon: Check, spin: false };
    case "offline":
      return { text: "Offline — will sync later", icon: CloudOff, spin: false };
    case "error":
      return {
        text: "Sync issue — will retry",
        icon: TriangleAlert,
        spin: false,
      };
    default:
      return { text: "Up to date", icon: Check, spin: false };
  }
}

export function ConfigurationSettings() {
  const state = useConfigSyncState();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const badge = statusLabel(state.status);

  const themeResolved = unifiedConfigEngine.resolvePath("appearance.theme");
  const modeResolved = unifiedConfigEngine.resolvePath("mode.primary_mode");
  const schemaResolved = unifiedConfigEngine.resolvePath("schema.strict_validation");

  const canonicalScopes = [
    {
      id: "scope-a",
      label: "User & Device Preferences (Theme, Fonts, Hotkeys, Chrome, Locale)",
      scopeTag: "Scope A · Personal (Never Forked)",
      layer: themeResolved.sourceLayer,
      locked: themeResolved.isLockedByAdmin,
      version: "v4",
    },
    {
      id: "scope-b",
      label: "Vault Manifest (.sidra/config.json · Mode, Canvas, Views, Schema, Study Rules)",
      scopeTag: "Scope B · Vault (Portable)",
      layer: modeResolved.isLockedByAdmin ? modeResolved.sourceLayer : schemaResolved.sourceLayer,
      locked: modeResolved.isLockedByAdmin || schemaResolved.isLockedByAdmin,
      version: "v4",
    },
    {
      id: "scope-c",
      label: "Runtime & Plugin Storage (workspace-state.json, mindmap-layout.json, plugin_kv)",
      scopeTag: "Scope C · Volatile / Local DB",
      layer: "session",
      locked: false,
      version: "v2",
    },
    {
      id: "scope-d",
      label: "Publishing, Citations & Collaborator Access Policy",
      scopeTag: "Scope D · Server Authoritative (RLS)",
      layer: "org_policy",
      locked: false,
      version: "v1",
    },
  ];

  const handleExport = () => {
    const blob = new Blob([serializeConfigExport()], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = configExportFileName();
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Configuration exported (Scope A + Vault Manifest v4)");
  };

  const handleImport = async (file: File) => {
    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text()) as {
        schema?: string;
        userPreferences?: unknown;
        vaultManifest?: unknown;
        centralConfig?: unknown;
      };
      let appliedCount = 0;

      if (parsed.userPreferences) {
        const checkPrefs = userPreferencesSchema.safeParse(parsed.userPreferences);
        if (checkPrefs.success) {
          useUserPreferencesStore.getState().setPreferences(checkPrefs.data, { markCustomized: true });
          appliedCount += 1;
        }
      }

      const rawManifest = parsed.vaultManifest ?? parsed.centralConfig ?? parsed;
      const migrated = migrateConfigV3ToV4(rawManifest);
      if (migrated) {
        const activeId = unifiedConfigEngine.getActiveVaultId();
        const ok = await unifiedConfigEngine.commitVaultManifest(activeId, migrated.manifest);
        if (ok) appliedCount += 1;
        if (migrated.migratedFromV3 && migrated.extractedUserPreferences) {
          useUserPreferencesStore
            .getState()
            .seedFromLegacyV3IfUncustomized(migrated.extractedUserPreferences);
        }
        if (migrated.migratedFromV3 && migrated.extractedPluginKv) {
          for (const [pluginId, kvData] of Object.entries(migrated.extractedPluginKv)) {
            await sidraAssetsDB.writePluginKv(activeId, pluginId, kvData);
          }
        }
      }

      if (appliedCount === 0) {
        throw new Error("File JSON tidak berisi UserPreferences atau Vault Manifest v3/v4 yang valid.");
      }
      toast.success(`Restored ${appliedCount} configuration scope(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not read that file");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleResetPersonal = () => {
    resetPersonalPreferencesOnly();
    toast.success("Personal preferences restored to defaults (Vault manifest untouched)");
  };

  const handleResetVault = async () => {
    setBusy(true);
    try {
      await resetActiveVaultManifestOnly();
      toast.success("Active vault manifest restored to defaults (Personal preferences untouched)");
    } finally {
      setBusy(false);
    }
  };

  const _legacyDefaultManifest = buildDefaultVaultManifestV4;
  void _legacyDefaultManifest;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="gap-1.5">
          <badge.icon className={`w-3.5 h-3.5 ${badge.spin ? "animate-spin" : ""}`} />
          {badge.text}
        </Badge>
        {state.lastSyncedAt && (
          <span className="text-xs text-muted-foreground">
            Last synced {new Date(state.lastSyncedAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Preferensi pribadi Anda (Scope A) disimpan aman di perangkat &amp; akun agar tidak pernah
        tertimpa saat me-fork vault. Kontrak pengetahuan setiap vault tersimpan portabel pada{" "}
        <code className="font-mono">.sidra/config.json</code> Schema v4 (Scope B).
      </p>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={handleExport} disabled={busy}>
          <Download className="w-3.5 h-3.5 mr-1.5" />
          Export configuration
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <Upload className="w-3.5 h-3.5 mr-1.5" />
          Import configuration
        </Button>
        <Button variant="ghost" size="sm" onClick={handleResetPersonal} disabled={busy}>
          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
          Reset Personal Only
        </Button>
        <Button variant="ghost" size="sm" onClick={handleResetVault} disabled={busy}>
          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
          Reset Vault Only
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImport(file);
          }}
        />
      </div>

      <div className="rounded-lg border border-border divide-y divide-border">
        {canonicalScopes.map((scope) => (
          <div key={scope.id} className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm truncate">{scope.label}</span>
              {scope.locked && (
                <Badge
                  variant="secondary"
                  className="sidra-text-2xs gap-1 px-1.5 py-0 border-warning/40 bg-warning/10 text-warning"
                >
                  <Lock className="w-2.5 h-2.5" />
                  Locked by Admin
                </Badge>
              )}
            </div>
            <span className="sidra-text-xs uppercase tracking-wide text-muted-foreground shrink-0">
              {scope.layer} · {scope.scopeTag} · {scope.version}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
