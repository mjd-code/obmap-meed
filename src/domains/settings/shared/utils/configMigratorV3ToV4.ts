/**
 * Lossless Migrator: Legacy `.sidra/config.json` Schema v3 -> 4-Scope Vault Manifest Schema v4 (`ADR-0026`).
 *
 * Extracts:
 * - Scope A (`appearance`, `hotkeys`, `safe_mode`) -> `extractedUserPreferences` (seeded into `UserPreferencesStore` ONLY on first-import when user has no customized prefs)
 * - Scope B (`VaultManifestV4`) -> pure portable `.sidra/config.json` v4
 * - Scope C (`extensions.plugin_configs`) -> `extractedPluginKv` (persisted to `SidraAssetsDB.plugin_kv`)
 * - Scope D (`publishing`, `access`) -> runtime overlay only (excluded from `.sidra/config.json`)
 */

import { sidraConfigV3Schema, type SidraConfigV3 } from './sidraConfigV3.schema';
import {
  buildDefaultVaultManifestV4,
  canonicalizeThemeId,
  vaultManifestV4Schema,
  type AccessRuntimeBlock,
  type AppearanceConfigBlock,
  type PublishingRuntimeBlock,
  type VaultManifestV4,
} from './sidraConfigV4.schema';

export interface ExtractedUserPreferencesV3 {
  appearance: AppearanceConfigBlock;
  hotkeys: Record<string, string>;
  safe_mode: boolean;
}

export interface V3ToV4MigrationResult {
  manifest: VaultManifestV4;
  migratedFromV3: boolean;
  extractedUserPreferences?: ExtractedUserPreferencesV3;
  extractedPluginKv?: Record<string, Record<string, unknown>>;
  extractedPublishing?: PublishingRuntimeBlock;
  extractedAccess?: AccessRuntimeBlock;
}

function mapV3ToV4Manifest(v3: SidraConfigV3): VaultManifestV4 {
  const gm = v3.visual_engine.graph_mode;
  const ds = v3.visual_engine.deterministic_solvers;
  return {
    ...(v3.$schema ? { $schema: v3.$schema } : {}),
    meta: {
      schema_version: 4,
      vault_id: v3.meta.vault_id,
      name: v3.meta.name,
      version: '4.0.0',
      config_path: '.sidra/config.json',
      sdk: '@sidra/sdk',
      default_license: v3.meta.default_license || v3.publishing.license || 'CC BY-SA 4.0',
    },
    mode: {
      primary_mode: v3.mode.primary_mode,
      starter_id: v3.mode.active_preset_id,
      preset_origin: v3.mode.preset_origin,
    },
    canvas_defaults: {
      layout: v3.mode.primary_mode === 'freeform' ? 'free-force' : 'deterministic',
      solver: ds.default_solver,
      connector_style: ds.connector_style,
      hide_orphans: gm.hide_orphan_nodes,
      repulsion_force: gm.repulsion_force,
      link_distance: gm.link_distance,
      center_gravity: gm.center_gravity,
      velocity_decay: gm.velocity_decay ?? 0.3,
      alpha_decay: gm.alpha_decay ?? 0.02,
      node_render_limit: gm.node_render_limit,
      label_fade_threshold: gm.label_fade_threshold,
      cluster_colors_enabled: gm.cluster_colors_enabled,
      branch_color_coding: ds.branch_color_coding,
      branch_spacing_px: ds.branch_spacing_px,
      keyboard_shortcuts_enabled: ds.keyboard_shortcuts_enabled,
    },
    views_defaults: {
      default_explorer_view: v3.deep_explorer.default_view,
      default_group_by: v3.deep_explorer.reorganize_by,
      restructure_mode: v3.deep_explorer.restructure_mode,
      default_depth: v3.deep_explorer.default_depth,
      branch_filter: v3.deep_explorer.branch_filter,
      show_orphans: v3.deep_explorer.show_orphans,
    },
    schema: {
      templates_dir: '.sidra/templates',
      default_template: v3.schema.default_template,
      required_yaml: [...v3.schema.required_yaml],
      epistemic_stages: [...v3.schema.epistemic_stages],
      strict_validation: v3.schema.strict_frontmatter_validation,
    },
    study_rules: {
      enabled: v3.academy.enabled,
      conditioning_mode: v3.academy.conditioning_mode ?? 'full_guided_gate',
      max_files_per_submission: v3.academy.max_files_per_submission,
      auto_collapse_locked_branches: v3.academy.auto_collapse_locked_branches ?? true,
      hierarchy: [...v3.academy.hierarchy],
      time_window: v3.academy.time_window,
      zen_focus_mode: v3.academy.zen_focus_mode,
      require_prerequisite_quiz: v3.academy.require_prerequisite_quiz,
      enforce_sequential_rps: v3.academy.enforce_sequential_rps ?? true,
    },
    recommended_extensions: [...v3.extensions.enabled],
  };
}

/**
 * Parses either a valid VaultManifestV4 or legacy SidraConfigV3 payload into a
 * lossless pure v4 migration result. Returns `null` if neither schema validates.
 */
export function migrateConfigV3ToV4(raw: unknown): V3ToV4MigrationResult | null {
  const v4Check = vaultManifestV4Schema.safeParse(raw);
  if (v4Check.success) {
    return {
      manifest: v4Check.data,
      migratedFromV3: false,
    };
  }

  const v3Check = sidraConfigV3Schema.safeParse(raw);
  if (!v3Check.success) return null;

  const v3 = v3Check.data;
  const manifest = mapV3ToV4Manifest(v3);
  const extractedAppearance = structuredClone(v3.appearance);
  extractedAppearance.theme = canonicalizeThemeId(extractedAppearance.theme);

  return {
    manifest,
    migratedFromV3: true,
    extractedUserPreferences: {
      appearance: extractedAppearance,
      hotkeys: structuredClone(v3.extensions.hotkeys ?? {}),
      safe_mode: Boolean(v3.extensions.safe_mode),
    },
    extractedPluginKv: structuredClone(v3.extensions.plugin_configs ?? {}),
    extractedPublishing: {
      default_lens: v3.publishing.default_lens,
      visibility: v3.publishing.visibility,
      license: v3.publishing.license,
      allow_citation: v3.publishing.allow_citation,
      allow_fork: v3.publishing.allow_fork,
      node_overrides: Object.fromEntries(
        Object.entries(v3.publishing.node_overrides ?? {}).map(([key, val]) => [
          key,
          { visibility: val.visibility, ...(val.lens ? { lens: val.lens } : {}) },
        ]),
      ),
    },
    extractedAccess: {
      default_scope: v3.access.default_scope,
      owner_handle: v3.access.owner_handle,
      role_matrix: v3.access.role_matrix.filter(
        (r): r is AccessRuntimeBlock['role_matrix'][number] => true,
      ),
      auto_backup_schedule: v3.access.auto_backup_schedule,
    },
  };
}

/** Guarantees a valid `VaultManifestV4`, upgrading legacy v3 payloads or building defaults. */
export function normalizeToVaultManifestV4(
  raw: unknown,
  fallback: { vaultId: string; name: string },
): V3ToV4MigrationResult {
  if (raw !== undefined && raw !== null) {
    const migrated = migrateConfigV3ToV4(raw);
    if (migrated) return migrated;
  }
  return {
    manifest: buildDefaultVaultManifestV4(fallback),
    migratedFromV3: false,
  };
}
