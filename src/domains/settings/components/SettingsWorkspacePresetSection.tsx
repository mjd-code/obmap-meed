import { useEffect, useState } from "react";
import { Check, Compass, Copy, Pencil, Plus, SlidersHorizontal, Sparkles, Star, Trash2 } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { HelpHint } from "@/global/components/HelpHint";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { resolveDomainPort } from "@/global/utils/domainPorts";
import { SettingsPresetImpactPreview } from "@/domains/settings/components/SettingsPresetImpactPreview";
import { SettingsPresetMiniHelpCard } from "@/domains/settings/components/SettingsPresetMiniHelpCard";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import {
  BUILT_IN_PRESETS,
  computePresetImpactDiff,
} from "@/domains/settings/shared/utils/presetCatalog";
import { openDeepExplorerTab } from "@/domains/workspace/shared/api/graphCanvasCommands";
import type { WorkspacePresetEntry } from "@/domains/settings/shared/utils/sidraConfigV4.schema";

/** Workspace Preset Dashboard, Built-in/Custom/Community Catalogs, Builder & Impact Diff Preview. */
export function SettingsWorkspacePresetSection() {
  const config = useSidraConfigStore((s) => s.config);
  const customPresets = useSidraConfigStore((s) => s.customPresets);
  const communityPresets = useSidraConfigStore((s) => s.communityPresets);
  const setCommunityPresets = useSidraConfigStore((s) => s.setCommunityPresets);
  const pendingPresetId = useSidraConfigStore((s) => s.pendingPresetId);
  const stagePreset = useSidraConfigStore((s) => s.stagePreset);
  const cancelPresetPreview = useSidraConfigStore((s) => s.cancelPresetPreview);
  const confirmApplyPreset = useSidraConfigStore((s) => s.confirmApplyPreset);
  const createCustomPreset = useSidraConfigStore((s) => s.createCustomPreset);
  const updateCustomPreset = useSidraConfigStore((s) => s.updateCustomPreset);
  const duplicatePreset = useSidraConfigStore((s) => s.duplicatePreset);
  const deleteCustomPreset = useSidraConfigStore((s) => s.deleteCustomPreset);
  const setDefaultCustomPreset = useSidraConfigStore((s) => s.setDefaultCustomPreset);
  const adoptCommunityPreset = useSidraConfigStore((s) => s.adoptCommunityPreset);

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [catalogGroup, setCatalogGroup] = useState<"built_in" | "user_custom" | "community">("built_in");

  useEffect(() => {
    let active = true;
    resolveDomainPort("communityPresets")
      .then((port) => port?.listCommunityPresets() ?? [])
      .then((items) => {
        if (active) setCommunityPresets(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [setCommunityPresets]);

  const allPresets = [...BUILT_IN_PRESETS, ...customPresets, ...communityPresets];
  const activePreset = allPresets.find((p) => p.id === config.mode.active_preset_id);
  const pendingPreset = pendingPresetId
    ? allPresets.find((p) => p.id === pendingPresetId) ?? null
    : null;
  const diffs = pendingPreset ? computePresetImpactDiff(config, pendingPreset) : [];

  const displayedList: readonly WorkspacePresetEntry[] =
    catalogGroup === "built_in"
      ? BUILT_IN_PRESETS
      : catalogGroup === "user_custom"
        ? customPresets
        : communityPresets;

  const handleCreateCustom = () => {
    if (!newName.trim()) return;
    createCustomPreset(newName, newDesc);
    setNewName("");
    setNewDesc("");
    setCatalogGroup("user_custom");
  };

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        id="dashboard-overview"
        icon={SlidersHorizontal}
        title="Workspace Preset Overview"
        description="Preset aktif menyelaraskan Graph Canvas, Deep Explorer, Tema global, dan aturan YAML vault secara langsung."
        badge={
          <div className="inline-flex items-center gap-1">
            <HelpHint topic="workspace-mode" />
            <Badge variant="info" className="sidra-text-2xs font-mono">{config.mode.primary_mode}</Badge>
          </div>
        }
        actions={
          <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 sidra-text-2xs gap-1" onClick={() => openDeepExplorerTab()}>
            <Compass className="h-3 w-3" /> Open Explorer View
          </Button>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="sidra-text-2xs text-muted-foreground">Active Starter</p>
            <p className="text-xs font-semibold text-foreground mt-0.5 truncate">
              {activePreset?.name ?? config.mode.active_preset_id}
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="sidra-text-2xs text-muted-foreground">Explorer · Solver · YAML Required</p>
            <p className="text-xs font-mono text-foreground mt-0.5 truncate">
              {config.deep_explorer.default_view} · {config.visual_engine.deterministic_solvers.default_solver} · {config.schema.required_yaml.length} YAML
            </p>
          </div>
          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="sidra-text-2xs text-muted-foreground">Workspace Mode · Study Rules</p>
            <p className="text-xs font-mono text-foreground mt-0.5 truncate">
              {config.mode.primary_mode} · {config.academy.enabled ? "Study Enabled" : "Standard"}
            </p>
          </div>
        </div>
      </SettingsSectionCard>

      <SettingsPresetMiniHelpCard preset={pendingPreset ?? activePreset ?? BUILT_IN_PRESETS[0]} isStaged={Boolean(pendingPreset)} />

      <SettingsSectionCard
        id="preset-catalog"
        icon={SlidersHorizontal}
        title="Preset Catalogs"
        description="Pilih katalog preset bawaan, kustom pribadi, atau preset terkurasi komunitas."
        actions={
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 gap-0.5">
            {(
              [
                { id: "built_in", label: `Built-in (${BUILT_IN_PRESETS.length})` },
                { id: "user_custom", label: `Custom (${customPresets.length})` },
                { id: "community", label: `Community (${communityPresets.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCatalogGroup(tab.id)}
                className={`px-2.5 py-1 rounded-md sidra-text-2xs font-medium transition-colors ${
                  catalogGroup === tab.id ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      >

        {displayedList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/15 p-6 text-center space-y-1.5">
            <p className="text-xs font-medium text-foreground">
              {catalogGroup === "user_custom"
                ? "Belum ada Custom Preset tersimpan."
                : "Belum ada Community Preset publik di Supabase."}
            </p>
            <p className="sidra-text-2xs text-muted-foreground">
              {catalogGroup === "user_custom"
                ? "Simpan konfigurasi vault saat ini lewat Custom Preset Builder di bawah."
                : "Pasang & publikasikan 5 Ideal Working Vaults di menu Vault Management agar preset komunitas muncul otomatis."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {displayedList.map((preset) => {
              const isActive = config.mode.active_preset_id === preset.id;
              const isStaged = pendingPresetId === preset.id;
              return (
                <div
                  key={preset.id}
                  data-workspace-preset-id={preset.id}
                  className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                    isStaged ? "border-primary bg-primary/10" : isActive ? "border-success/60 bg-success/5" : "border-border bg-background/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-semibold text-foreground truncate">{preset.name}</p>
                        {preset.badge && <Badge variant="outline" className="sidra-text-2xs px-1.5">{preset.badge}</Badge>}
                      </div>
                      <p className="sidra-text-2xs text-muted-foreground mt-0.5 line-clamp-2">{preset.description}</p>
                    </div>
                    {isActive && <Check className="h-4 w-4 text-success shrink-0" />}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <span className="sidra-text-2xs font-mono text-muted-foreground">
                      {preset.configPatch.defaultView} · {preset.configPatch.theme}
                    </span>
                    <div className="flex items-center gap-1">
                      {catalogGroup === "community" ? (
                        <>
                          <Button type="button" size="sm" variant="outline" className="h-7 px-2 sidra-text-2xs" onClick={() => adoptCommunityPreset(preset.id, true)}>
                            Fork to Custom
                          </Button>
                          <Button type="button" size="sm" className="h-7 px-2.5 sidra-text-2xs" onClick={() => stagePreset(preset.id)}>
                            Preview Impact
                          </Button>
                        </>
                      ) : (
                        <>
                          {catalogGroup === "user_custom" && (
                            <>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                title="Edit Custom Preset"
                                onClick={() => {
                                  setEditingPresetId(preset.id);
                                  setEditName(preset.name);
                                  setEditDesc(preset.description);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Jadikan Default Custom" onClick={() => setDefaultCustomPreset(preset.id)}>
                                <Star className="h-3.5 w-3.5" />
                              </Button>
                              <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-destructive" title="Hapus Custom Preset" onClick={() => deleteCustomPreset(preset.id)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Duplikasi Preset" onClick={() => duplicatePreset(preset.id)}>
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button type="button" size="sm" variant={isStaged ? "secondary" : "default"} className="h-7 px-2.5 sidra-text-2xs" onClick={() => stagePreset(preset.id)}>
                            {isStaged ? "Staged" : "Pratinjau & Terapkan"}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {editingPresetId === preset.id && (
                    <div className="pt-2 border-t border-border/60 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <Input value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="Edit nama preset" className="h-7 text-xs" />
                        <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} aria-label="Edit deskripsi preset" className="h-7 text-xs" />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <Button type="button" size="sm" variant="ghost" className="h-6 px-2 sidra-text-2xs" onClick={() => setEditingPresetId(null)}>Batal</Button>
                        <Button
                          type="button"
                          size="sm"
                          className="h-6 px-2.5 sidra-text-2xs"
                          onClick={() => {
                            updateCustomPreset(preset.id, { name: editName, description: editDesc });
                            setEditingPresetId(null);
                          }}
                        >
                          Simpan Perubahan
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SettingsSectionCard>

      <SettingsSectionCard
        id="custom-preset-builder"
        icon={Sparkles}
        title="Custom Preset Builder"
        description="Simpan konfigurasi vault saat ini sebagai Custom Preset yang dapat dipakai ulang."
      >
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nama preset baru..." className="h-8 text-xs" />
          <Input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Deskripsi singkat (opsional)..." className="h-8 text-xs" />
          <Button type="button" size="sm" onClick={handleCreateCustom} disabled={!newName.trim()} className="h-8 gap-1 text-xs">
            <Plus className="h-3.5 w-3.5" /> Simpan Preset
          </Button>
        </div>
      </SettingsSectionCard>

      <SettingsPresetImpactPreview pendingPreset={pendingPreset} diffs={diffs} onCancel={cancelPresetPreview} onConfirm={confirmApplyPreset} />
    </div>
  );
}
