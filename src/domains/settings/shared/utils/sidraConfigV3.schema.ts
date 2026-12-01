/**
 * Legacy Zod Schema v3 validator retained exclusively for lossless v3 -> v4 migration (`ADR-0026`).
 * New code must use `sidraConfigV4.schema.ts` (`VaultManifestV4` + `UserPreferences`).
 */

import { z } from 'zod';
import {
  appearancePreferencesSchema,
  buildDefaultRuntimeOverlay,
  buildDefaultVaultManifestV4,
  DEFAULT_APPEARANCE_CONFIG_V4,
} from './sidraConfigV4.schema';

export const visualEngineConfigBlockV3Schema = z.object({
  graph_mode: z.object({
    repulsion_force: z.number(),
    link_distance: z.number().positive(),
    center_gravity: z.number().min(0).max(2),
    velocity_decay: z.number().min(0.01).max(1).default(0.3),
    alpha_decay: z.number().min(0.001).max(0.5).default(0.02),
    node_render_limit: z.number().int().positive(),
    label_fade_threshold: z.number().min(0).max(5),
    cluster_colors_enabled: z.boolean(),
    hide_orphan_nodes: z.boolean(),
  }),
  deterministic_solvers: z.object({
    default_solver: z.enum(['mindmap', 'fishbone', 'timeline', 'argument-map', 'skill-tree']),
    connector_style: z.enum(['bezier', 'orthogonal', 'straight']),
    branch_color_coding: z.boolean(),
    branch_spacing_px: z.number().positive(),
    keyboard_shortcuts_enabled: z.boolean(),
  }),
});

export type VisualEngineConfigBlock = z.infer<typeof visualEngineConfigBlockV3Schema>;

export const sidraConfigV3Schema = z.object({
  $schema: z.string().optional(),
  meta: z.object({
    schema_version: z.literal(3),
    vault_id: z.string().min(1),
    name: z.string().min(1),
    version: z.string().min(1),
    config_path: z.literal('.sidra/config.json'),
    sdk: z.literal('@sidra/sdk'),
    default_license: z.string().min(1),
  }),
  mode: z.object({
    primary_mode: z.enum(['freeform', 'atlas', 'studio', 'academy']),
    active_preset_id: z.string().min(1),
    preset_origin: z.enum(['core_preset', 'user_custom', 'community_preset']),
    roadmap_note: z.string().default('scholar_mode_v2_2_preview'),
  }),
  deep_explorer: z.object({
    default_view: z.enum(['graph', 'diagram', 'table', 'cards']),
    reorganize_by: z.enum(['hierarchy', 'properties', 'tags', 'backlinks', 'keywords']),
    restructure_mode: z.enum(['virtual_grouping', 'physical_file_sync']),
    default_depth: z.number().int().min(1).max(12),
    branch_filter: z.string(),
    show_orphans: z.boolean(),
  }),
  appearance: appearancePreferencesSchema,
  visual_engine: visualEngineConfigBlockV3Schema,
  schema: z.object({
    default_template: z.string().min(1),
    required_yaml: z.array(z.string()),
    epistemic_stages: z.array(z.enum(['seedling', 'budding', 'evergreen', 'published', 'mastered'])),
    strict_frontmatter_validation: z.boolean(),
  }),
  publishing: z.object({
    default_lens: z.enum(['atlas', 'publication', 'course', 'template']),
    visibility: z.enum(['public_listed', 'public_unlisted', 'shared', 'private']),
    license: z.string().min(1),
    allow_citation: z.boolean(),
    allow_fork: z.boolean(),
    node_overrides: z.record(
      z.string(),
      z.object({
        visibility: z.enum(['public_listed', 'public_unlisted', 'shared', 'private']),
        lens: z.enum(['atlas', 'publication', 'course', 'template']).optional(),
      }),
    ),
  }),
  access: z.object({
    default_scope: z.enum(['vault', 'node']),
    owner_handle: z.string().min(1),
    role_matrix: z.array(
      z.enum(['viewer', 'commenter', 'contributor', 'editor', 'admin', 'student', 'teacher', 'institution_admin']),
    ),
    auto_backup_schedule: z.enum(['manual', 'hourly', 'daily', 'weekly']),
  }),
  academy: z.object({
    enabled: z.boolean(),
    hierarchy: z.array(z.enum(['falsafah', 'kurikulum', 'silabus', 'rps', 'instruksi'])),
    max_files_per_submission: z.number().int().positive(),
    time_window: z.string(),
    zen_focus_mode: z.boolean(),
    require_prerequisite_quiz: z.boolean(),
    conditioning_mode: z
      .enum(['full_guided_gate', 'soft_preview', 'strict_click_block'])
      .default('full_guided_gate'),
    auto_collapse_locked_branches: z.boolean().default(true),
    enforce_sequential_rps: z.boolean().default(true),
  }),
  extensions: z.object({
    sdk_package: z.literal('@sidra/sdk'),
    enabled: z.array(z.string()),
    safe_mode: z.boolean().default(false),
    plugin_configs: z.record(z.string(), z.record(z.string(), z.unknown())).default({}),
    hotkeys: z.record(z.string(), z.string()).default({}),
    community_presets: z.array(z.string()),
  }),
});

export type SidraConfigV3 = z.infer<typeof sidraConfigV3Schema>;
export const DEFAULT_APPEARANCE_CONFIG_V3 = DEFAULT_APPEARANCE_CONFIG_V4;

/** Legacy v3 test fixture factory backed by Schema v4 defaults (for v3->v4 migration tests). */
export function buildDefaultSidraConfigV3(params: { vaultId: string; name: string }): SidraConfigV3 {
  const m = buildDefaultVaultManifestV4(params);
  const overlay = buildDefaultRuntimeOverlay({ primaryMode: m.mode.primary_mode });
  const primaryMode = m.mode.primary_mode === 'study' ? 'academy' : m.mode.primary_mode;
  return {
    meta: {
      schema_version: 3,
      vault_id: m.meta.vault_id,
      name: m.meta.name,
      version: '3.0.0',
      config_path: '.sidra/config.json',
      sdk: '@sidra/sdk',
      default_license: m.meta.default_license,
    },
    mode: {
      primary_mode: primaryMode,
      active_preset_id: m.mode.starter_id,
      preset_origin: m.mode.preset_origin,
      roadmap_note: 'scholar_mode_v2_2_preview',
    },
    deep_explorer: {
      default_view: m.views_defaults.default_explorer_view === 'tree' ? 'graph' : m.views_defaults.default_explorer_view,
      reorganize_by: m.views_defaults.default_group_by,
      restructure_mode: m.views_defaults.restructure_mode,
      default_depth: m.views_defaults.default_depth,
      branch_filter: m.views_defaults.branch_filter,
      show_orphans: m.views_defaults.show_orphans,
    },
    appearance: structuredClone(DEFAULT_APPEARANCE_CONFIG_V4),
    visual_engine: {
      graph_mode: {
        repulsion_force: m.canvas_defaults.repulsion_force,
        link_distance: m.canvas_defaults.link_distance,
        center_gravity: m.canvas_defaults.center_gravity,
        velocity_decay: m.canvas_defaults.velocity_decay,
        alpha_decay: m.canvas_defaults.alpha_decay,
        node_render_limit: m.canvas_defaults.node_render_limit,
        label_fade_threshold: m.canvas_defaults.label_fade_threshold,
        cluster_colors_enabled: m.canvas_defaults.cluster_colors_enabled,
        hide_orphan_nodes: m.canvas_defaults.hide_orphans,
      },
      deterministic_solvers: {
        default_solver: m.canvas_defaults.solver,
        connector_style: m.canvas_defaults.connector_style,
        branch_color_coding: m.canvas_defaults.branch_color_coding,
        branch_spacing_px: m.canvas_defaults.branch_spacing_px,
        keyboard_shortcuts_enabled: m.canvas_defaults.keyboard_shortcuts_enabled,
      },
    },
    schema: {
      default_template: m.schema.default_template,
      required_yaml: [...m.schema.required_yaml],
      epistemic_stages: [...m.schema.epistemic_stages],
      strict_frontmatter_validation: m.schema.strict_validation,
    },
    publishing: structuredClone(overlay.publishing),
    access: {
      ...structuredClone(overlay.access),
      role_matrix: overlay.access.role_matrix.map((role) =>
        role === 'guest' ? 'viewer' : role,
      ),
    },
    academy: {
      enabled: m.study_rules.enabled,
      hierarchy: [...m.study_rules.hierarchy],
      max_files_per_submission: m.study_rules.max_files_per_submission,
      time_window: m.study_rules.time_window,
      zen_focus_mode: m.study_rules.zen_focus_mode,
      require_prerequisite_quiz: m.study_rules.require_prerequisite_quiz,
      conditioning_mode: m.study_rules.conditioning_mode === 'guided_gate' ? 'full_guided_gate' : m.study_rules.conditioning_mode,
      auto_collapse_locked_branches: m.study_rules.auto_collapse_locked_branches,
      enforce_sequential_rps: m.study_rules.enforce_sequential_rps,
    },
    extensions: {
      sdk_package: '@sidra/sdk',
      enabled: [...m.recommended_extensions],
      safe_mode: false,
      plugin_configs: {},
      hotkeys: {},
      community_presets: [],
    },
  };
}
