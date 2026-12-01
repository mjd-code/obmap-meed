import { create } from 'zustand';
import { toast } from 'sonner';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import {
  formatAppConfigJson,
  validateAppConfigJson,
  type ConfigValidationResult,
} from '@/domains/settings/shared/utils/configSchemaValidator';
import {
  applyPresetToManifest,
  BUILT_IN_PRESETS,
  COMMUNITY_PRESETS,
  INITIAL_USER_CUSTOM_PRESETS,
} from '@/domains/settings/shared/utils/presetCatalog';
import {
  buildDefaultUserPreferences,
  buildDefaultVaultManifestV4,
  composeEffectiveRuntimeConfig,
  type AccessRuntimeBlock,
  type DeepExplorerViewKind,
  type EffectiveRuntimeConfig,
  type PublishingRuntimeBlock,
  type VaultManifestV4,
  type WorkspaceModeId,
  type WorkspacePresetEntry,
} from '@/domains/settings/shared/utils/sidraConfigV4.schema';

const DEFAULT_VAULT_ID = 'local-default';
const DEFAULT_VAULT_NAME = 'Sidra Vault';
const CUSTOM_PRESETS_STORAGE_KEY = 'sidra-custom-presets';

const LEGACY_DEMO_CUSTOM_PRESET_IDS = new Set([
  'custom-neuro-symbolic',
  'custom-sprint-literatur',
]);

function filterLegacyDemoPresets(items: unknown[]): WorkspacePresetEntry[] {
  return items.filter(
    (item): item is WorkspacePresetEntry =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as { id?: unknown }).id === 'string' &&
      !LEGACY_DEMO_CUSTOM_PRESET_IDS.has((item as { id: string }).id),
  );
}

function loadPersistedCustomPresets(): WorkspacePresetEntry[] {
  if (typeof window === 'undefined') return [...INITIAL_USER_CUSTOM_PRESETS];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
    if (!raw) return [...INITIAL_USER_CUSTOM_PRESETS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...INITIAL_USER_CUSTOM_PRESETS];
    const cleaned = filterLegacyDemoPresets(parsed);
    if (cleaned.length !== parsed.length) {
      window.localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [...INITIAL_USER_CUSTOM_PRESETS];
  }
}

function persistCustomPresets(presets: WorkspacePresetEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota / restricted storage environments.
  }
}

const INITIAL_MANIFEST = buildDefaultVaultManifestV4({
  vaultId: DEFAULT_VAULT_ID,
  name: DEFAULT_VAULT_NAME,
});
const INITIAL_CONFIG = composeEffectiveRuntimeConfig(
  INITIAL_MANIFEST,
  buildDefaultUserPreferences(),
);

interface SidraConfigState {
  vaultId: string;
  vaultName: string;
  manifest: VaultManifestV4;
  config: EffectiveRuntimeConfig;
  rawDraft: string;
  isRawDirty: boolean;
  customPresets: WorkspacePresetEntry[];
  communityPresets: WorkspacePresetEntry[];
  pendingPresetId: string | null;
  applyProjection: (
    vaultId: string,
    vaultName: string,
    manifest: VaultManifestV4,
    effectiveConfig: EffectiveRuntimeConfig,
  ) => void;
  hydrateForVault: (vaultId: string, vaultName: string) => void;
  setCommunityPresets: (items: WorkspacePresetEntry[]) => void;
  stagePreset: (presetId: string) => void;
  cancelPresetPreview: () => void;
  confirmApplyPreset: () => boolean;
  createCustomPreset: (name: string, description: string, basePresetId?: string) => WorkspacePresetEntry;
  updateCustomPreset: (
    presetId: string,
    patch: { name?: string; description?: string; primaryMode?: WorkspaceModeId; defaultView?: DeepExplorerViewKind },
  ) => boolean;
  duplicatePreset: (presetId: string) => WorkspacePresetEntry | null;
  deleteCustomPreset: (presetId: string) => void;
  setDefaultCustomPreset: (presetId: string) => void;
  adoptCommunityPreset: (presetId: string, customize?: boolean) => WorkspacePresetEntry | null;
  setRawDraft: (next: string) => void;
  formatRawDraft: () => boolean;
  applyRawDraft: () => ConfigValidationResult;
  resetRawDraft: () => void;
  patchDeepExplorer: (patch: Partial<EffectiveRuntimeConfig['deep_explorer']>) => void;
  patchVisualEngine: (patch: Partial<EffectiveRuntimeConfig['visual_engine']>) => void;
  patchAcademy: (patch: Partial<VaultManifestV4['study_rules']>) => void;
  patchStudyRules: (patch: Partial<VaultManifestV4['study_rules']>) => void;
  patchSchema: (patch: Partial<VaultManifestV4['schema']>) => void;
  patchPublishing: (patch: Partial<PublishingRuntimeBlock>) => void;
  patchAccess: (patch: Partial<AccessRuntimeBlock>) => void;
  patchAppearance: (patch: Partial<EffectiveRuntimeConfig['appearance']>) => void;
  patchExtensions: (patch: Partial<EffectiveRuntimeConfig['extensions']>) => void;
  resetStore: () => void;
}

function getAllPresets(
  customPresets: WorkspacePresetEntry[],
  communityPresets: readonly WorkspacePresetEntry[] = COMMUNITY_PRESETS,
): WorkspacePresetEntry[] {
  return [...BUILT_IN_PRESETS, ...customPresets, ...communityPresets];
}

export const useSidraConfigStore = create<SidraConfigState>((set, get) => ({
  vaultId: DEFAULT_VAULT_ID,
  vaultName: DEFAULT_VAULT_NAME,
  manifest: INITIAL_MANIFEST,
  config: INITIAL_CONFIG,
  rawDraft: JSON.stringify(INITIAL_MANIFEST, null, 2),
  isRawDirty: false,
  customPresets: loadPersistedCustomPresets(),
  communityPresets: [...COMMUNITY_PRESETS],
  pendingPresetId: null,

  setCommunityPresets: (communityPresets) => set({ communityPresets }),

  applyProjection: (vaultId, vaultName, manifest, effectiveConfig) => {
    const prevState = get();
    const nextManifestJson = JSON.stringify(manifest, null, 2);
    const prevManifestJson = JSON.stringify(prevState.manifest, null, 2);
    if (prevState.vaultId === vaultId && nextManifestJson === prevManifestJson) {
      set({ vaultName, config: effectiveConfig });
      return;
    }
    set({
      vaultId,
      vaultName,
      manifest,
      config: effectiveConfig,
      rawDraft: nextManifestJson,
      isRawDirty: false,
    });
  },

  hydrateForVault: (vaultId, vaultName) => {
    const id = vaultId || DEFAULT_VAULT_ID;
    const name = vaultName || DEFAULT_VAULT_NAME;
    set({ pendingPresetId: null });
    void unifiedConfigEngine.hydrateVault(id, name);
  },

  stagePreset: (presetId) => set({ pendingPresetId: presetId }),
  cancelPresetPreview: () => set({ pendingPresetId: null }),

  confirmApplyPreset: () => {
    const { pendingPresetId, customPresets, communityPresets, manifest, config, vaultId } = get();
    const preset = pendingPresetId
      ? getAllPresets(customPresets, communityPresets).find((p) => p.id === pendingPresetId)
      : undefined;
    if (!preset) return false;

    const nextManifest = applyPresetToManifest(manifest, preset);
    const check = validateAppConfigJson(JSON.stringify(nextManifest, null, 2));
    if (!check.valid || !check.parsed) {
      toast.error('Preset gagal divalidasi terhadap Schema v4.');
      return false;
    }

    unifiedConfigEngine.commitVaultManifestSync(vaultId, check.parsed);
    unifiedConfigEngine.patchRuntimeScopeDOverlay(vaultId, {
      publishing: {
        ...config.publishing,
        default_lens: preset.configPatch.defaultLens,
      },
    });
    set({ pendingPresetId: null });
    toast.success(`Preset "${preset.name}" diterapkan ke Vault Manifest .sidra/config.json (Scope B).`);
    return true;
  },

  createCustomPreset: (name, description, basePresetId) => {
    const { customPresets, communityPresets, config } = get();
    const base = getAllPresets(customPresets, communityPresets).find((p) => p.id === basePresetId);
    const entry: WorkspacePresetEntry = {
      id: `custom-${Date.now()}`,
      name: name.trim() || `Custom Preset ${customPresets.length + 1}`,
      group: 'user_custom',
      primaryMode: config.mode.primary_mode,
      origin: 'user_custom',
      authorHandle: config.access.owner_handle,
      description:
        description.trim() ||
        base?.description ||
        'Preset kustom berbasis konfigurasi vault aktif.',
      badge: 'User Custom',
      configPatch: {
        primaryMode: config.mode.primary_mode,
        presetOrigin: 'user_custom',
        defaultView: config.deep_explorer.default_view,
        reorganizeBy: config.deep_explorer.reorganize_by,
        restructureMode: config.deep_explorer.restructure_mode,
        defaultSolver: config.visual_engine.deterministic_solvers.default_solver,
        connectorStyle: config.visual_engine.deterministic_solvers.connector_style,
        hideOrphanNodes: config.visual_engine.graph_mode.hide_orphan_nodes,
        defaultLens: config.publishing.default_lens,
        academyEnabled: config.study_rules.enabled,
        zenFocusMode: config.study_rules.zen_focus_mode,
        defaultTemplate: config.schema.default_template,
        requiredYaml: [...config.schema.required_yaml],
        strictValidation: config.schema.strict_validation,
      },
    };
    const next = [entry, ...customPresets];
    persistCustomPresets(next);
    set({ customPresets: next });
    toast.success(`Custom Preset "${entry.name}" disimpan.`);
    return entry;
  },

  updateCustomPreset: (presetId, patch) => {
    const { customPresets } = get();
    if (!customPresets.some((p) => p.id === presetId)) return false;
    const next = customPresets.map((p) => {
      if (p.id !== presetId) return p;
      const nextMode = patch.primaryMode ?? p.primaryMode;
      const nextView = patch.defaultView ?? p.configPatch.defaultView;
      return {
        ...p,
        name: patch.name !== undefined && patch.name.trim() ? patch.name.trim() : p.name,
        description: patch.description !== undefined ? patch.description.trim() : p.description,
        primaryMode: nextMode,
        configPatch: {
          ...p.configPatch,
          primaryMode: nextMode === 'scholar' ? p.configPatch.primaryMode : nextMode,
          defaultView: nextView,
        },
      };
    });
    persistCustomPresets(next);
    set({ customPresets: next });
    toast.success('Custom Preset diperbarui.');
    return true;
  },

  duplicatePreset: (presetId) => {
    const { customPresets, communityPresets } = get();
    const src = getAllPresets(customPresets, communityPresets).find((p) => p.id === presetId);
    if (!src) return null;
    const copy: WorkspacePresetEntry = {
      ...src,
      id: `custom-${Date.now()}`,
      name: `${src.name} (Copy)`,
      group: 'user_custom',
      origin: 'user_custom',
      isDefault: false,
      previewOnly: false,
      badge: 'Duplicated Custom',
      configPatch: { ...src.configPatch, presetOrigin: 'user_custom' },
    };
    const next = [copy, ...customPresets];
    persistCustomPresets(next);
    set({ customPresets: next });
    toast.success(`Preset "${src.name}" diduplikasi ke User Custom Presets.`);
    return copy;
  },

  deleteCustomPreset: (presetId) => {
    const next = get().customPresets.filter((p) => p.id !== presetId);
    persistCustomPresets(next);
    set({ customPresets: next });
    toast.info('Custom preset dihapus.');
  },

  setDefaultCustomPreset: (presetId) => {
    const next = get().customPresets.map((p) => ({
      ...p,
      isDefault: p.id === presetId,
      badge: p.id === presetId ? 'Default Custom' : undefined,
    }));
    persistCustomPresets(next);
    set({ customPresets: next });
    toast.success('Custom preset ditetapkan sebagai default.');
  },

  adoptCommunityPreset: (presetId, customize = false) => {
    const target = get().communityPresets.find((p) => p.id === presetId);
    if (!target) return null;
    if (customize) {
      const adopted: WorkspacePresetEntry = {
        ...target,
        id: `custom-${Date.now()}`,
        name: `${target.name} (Customized)`,
        group: 'user_custom',
        origin: 'user_custom',
        badge: 'Adopted Custom',
        configPatch: { ...target.configPatch, presetOrigin: 'user_custom' },
      };
      const next = [adopted, ...get().customPresets];
      persistCustomPresets(next);
      set({ customPresets: next, pendingPresetId: adopted.id });
      toast.success('Community preset disalin ke Custom Presets untuk pratinjau.');
      return adopted;
    }
    set({ pendingPresetId: target.id });
    return target;
  },

  setRawDraft: (rawDraft) => set({ rawDraft, isRawDirty: true }),

  formatRawDraft: () => {
    const formatted = formatAppConfigJson(get().rawDraft);
    if (!formatted.ok || !formatted.formatted) {
      toast.error('Tidak dapat memformat JSON sebelum sintaks & Schema v4 valid.');
      return false;
    }
    set({ rawDraft: formatted.formatted });
    toast.success('JSON Vault Manifest .sidra/config.json dirapikan.');
    return true;
  },

  applyRawDraft: () => {
    const check = validateAppConfigJson(get().rawDraft);
    if (!check.valid || !check.parsed) {
      toast.error('Penyimpanan ditolak: perbaiki error Schema v4 terlebih dahulu.');
      return check;
    }
    unifiedConfigEngine.commitVaultManifestSync(get().vaultId, check.parsed);
    toast.success('Perubahan .sidra/config.json Schema v4 diterapkan.');
    return check;
  },

  resetRawDraft: () => {
    set({ rawDraft: JSON.stringify(get().manifest, null, 2), isRawDirty: false });
    toast.info('Draf .sidra/config.json disinkronkan ulang ke manifest aktif.');
  },

  patchDeepExplorer: (patch) => {
    const { manifest, vaultId } = get();
    const next = structuredClone(manifest);
    if (patch.default_view !== undefined) next.views_defaults.default_explorer_view = patch.default_view;
    if (patch.reorganize_by !== undefined) next.views_defaults.default_group_by = patch.reorganize_by;
    if (patch.restructure_mode !== undefined) next.views_defaults.restructure_mode = patch.restructure_mode;
    if (patch.default_depth !== undefined) next.views_defaults.default_depth = patch.default_depth;
    if (patch.branch_filter !== undefined) next.views_defaults.branch_filter = patch.branch_filter;
    if (patch.show_orphans !== undefined) next.views_defaults.show_orphans = patch.show_orphans;
    unifiedConfigEngine.commitVaultManifestSync(vaultId, next);
  },

  patchVisualEngine: (patch) => {
    const { manifest, vaultId } = get();
    const next = structuredClone(manifest);
    if (patch.graph_mode) {
      const gm = patch.graph_mode;
      next.canvas_defaults.repulsion_force = gm.repulsion_force;
      next.canvas_defaults.link_distance = gm.link_distance;
      next.canvas_defaults.center_gravity = gm.center_gravity;
      next.canvas_defaults.velocity_decay = gm.velocity_decay;
      next.canvas_defaults.alpha_decay = gm.alpha_decay;
      next.canvas_defaults.node_render_limit = gm.node_render_limit;
      next.canvas_defaults.label_fade_threshold = gm.label_fade_threshold;
      next.canvas_defaults.cluster_colors_enabled = gm.cluster_colors_enabled;
      next.canvas_defaults.hide_orphans = gm.hide_orphan_nodes;
    }
    if (patch.deterministic_solvers) {
      const ds = patch.deterministic_solvers;
      next.canvas_defaults.solver = ds.default_solver;
      next.canvas_defaults.connector_style = ds.connector_style;
      next.canvas_defaults.branch_color_coding = ds.branch_color_coding;
      next.canvas_defaults.branch_spacing_px = ds.branch_spacing_px;
      next.canvas_defaults.keyboard_shortcuts_enabled = ds.keyboard_shortcuts_enabled;
    }
    unifiedConfigEngine.commitVaultManifestSync(vaultId, next);
  },

  patchAcademy: (patch) => {
    const { manifest, vaultId } = get();
    unifiedConfigEngine.commitVaultManifestSync(vaultId, {
      ...manifest,
      study_rules: { ...manifest.study_rules, ...patch },
    });
  },

  patchStudyRules: (patch) => {
    get().patchAcademy(patch);
  },

  patchSchema: (patch) => {
    const { manifest, vaultId } = get();
    unifiedConfigEngine.commitVaultManifestSync(vaultId, {
      ...manifest,
      schema: { ...manifest.schema, ...patch },
    });
  },

  patchPublishing: (patch) => {
    const { manifest, config, vaultId } = get();
    const nextPublishing = { ...config.publishing, ...patch };
    unifiedConfigEngine.patchRuntimeScopeDOverlay(vaultId, { publishing: nextPublishing });
    if (patch.license && patch.license !== manifest.meta.default_license) {
      unifiedConfigEngine.commitVaultManifestSync(vaultId, {
        ...manifest,
        meta: { ...manifest.meta, default_license: patch.license },
      });
    }
  },

  patchAccess: (patch) => {
    const { config, vaultId } = get();
    unifiedConfigEngine.patchRuntimeScopeDOverlay(vaultId, {
      access: { ...config.access, ...patch },
    });
  },

  patchAppearance: (patch) => {
    useUserPreferencesStore.getState().patchAppearance(patch);
  },

  patchExtensions: (patch) => {
    const { manifest, vaultId } = get();
    if (patch.enabled) {
      unifiedConfigEngine.commitVaultManifestSync(vaultId, {
        ...manifest,
        recommended_extensions: [...patch.enabled],
      });
    }
    if (patch.safe_mode !== undefined) {
      useUserPreferencesStore.getState().setSafeMode(patch.safe_mode);
    }
    if (patch.hotkeys) {
      useUserPreferencesStore.getState().setHotkeys(patch.hotkeys);
    }
  },

  resetStore: () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(CUSTOM_PRESETS_STORAGE_KEY);
      } catch {
        // Ignore storage restrictions.
      }
    }
    set({
      customPresets: [...INITIAL_USER_CUSTOM_PRESETS],
      communityPresets: [...COMMUNITY_PRESETS],
      pendingPresetId: null,
    });
    unifiedConfigEngine.resetForTesting();
  },
}));

unifiedConfigEngine.registerSidraConfigBridge((vaultId, vaultName, manifest, effectiveConfig) => {
  useSidraConfigStore.getState().applyProjection(vaultId, vaultName, manifest, effectiveConfig);
});
