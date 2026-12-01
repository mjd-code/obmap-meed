/**
 * Scope B — Portable Vault Manifest Schema v4 (`.sidra/config.json`, `ADR-0026`).
 * Extracted to `src/global/config/` so Vault, Settings, and Workspace share the
 * schema contract with zero mutual circular imports (`ADR-0029`).
 */

import { z } from 'zod';
import type {
  DeepExplorerViewKind,
  PresetOrigin,
  WorkspaceModeId,
} from '@/global/types/domainContracts';

export const ACADEMY_CONDITIONING_MODES = [
  'full_guided_gate',
  'soft_preview',
  'strict_click_block',
] as const;
export type AcademyConditioningMode = (typeof ACADEMY_CONDITIONING_MODES)[number];
export type StudyConditioningModeInput = AcademyConditioningMode | 'guided_gate';

export function normalizeConditioningMode(mode?: string): AcademyConditioningMode {
  if (mode === 'soft_preview' || mode === 'strict_click_block') return mode;
  return 'full_guided_gate';
}

export function normalizeWorkspaceModeId(mode?: string): WorkspaceModeId {
  if (mode === 'study') return 'academy';
  if (mode === 'freeform' || mode === 'atlas' || mode === 'studio' || mode === 'academy') {
    return mode;
  }
  return 'freeform';
}

/** Scope B — Portable Vault Manifest `.sidra/config.json` (Schema v4, strictly scoped). */
export const vaultManifestV4Schema = z
  .object({
    $schema: z.string().optional(),
    meta: z
      .object({
        schema_version: z.literal(4),
        vault_id: z.string().min(1),
        name: z.string().min(1),
        version: z.string().min(1).default('4.0.0'),
        config_path: z.literal('.sidra/config.json').default('.sidra/config.json'),
        sdk: z.literal('@sidra/sdk').default('@sidra/sdk'),
        default_license: z.string().min(1).default('CC BY-SA 4.0'),
      })
      .strict(),
    mode: z
      .object({
        primary_mode: z.enum(['freeform', 'atlas', 'studio', 'study', 'academy']),
        starter_id: z.string().min(1),
        preset_origin: z.enum(['core_preset', 'user_custom', 'community_preset']).default('core_preset'),
      })
      .strict(),
    canvas_defaults: z
      .object({
        layout: z.enum(['free-force', 'deterministic']).default('free-force'),
        solver: z.enum(['mindmap', 'fishbone', 'timeline', 'argument-map', 'skill-tree']).default('mindmap'),
        connector_style: z.enum(['bezier', 'orthogonal', 'straight']).default('bezier'),
        hide_orphans: z.boolean().default(false),
        repulsion_force: z.number().default(240),
        link_distance: z.number().positive().default(110),
        center_gravity: z.number().min(0).max(2).default(0.35),
        velocity_decay: z.number().min(0.01).max(1).default(0.3),
        alpha_decay: z.number().min(0.001).max(0.5).default(0.02),
        node_render_limit: z.number().int().positive().default(400),
        label_fade_threshold: z.number().min(0).max(5).default(0.65),
        cluster_colors_enabled: z.boolean().default(true),
        branch_color_coding: z.boolean().default(true),
        branch_spacing_px: z.number().positive().default(48),
        keyboard_shortcuts_enabled: z.boolean().default(true),
      })
      .strict(),
    views_defaults: z
      .object({
        default_explorer_view: z.enum(['graph', 'diagram', 'table', 'cards', 'tree']).default('cards'),
        default_group_by: z.enum(['hierarchy', 'properties', 'tags', 'backlinks', 'keywords']).default('tags'),
        restructure_mode: z.enum(['virtual_grouping', 'physical_file_sync']).default('virtual_grouping'),
        default_depth: z.number().int().min(1).max(12).default(3),
        branch_filter: z.string().default('all'),
        show_orphans: z.boolean().default(true),
      })
      .strict(),
    schema: z
      .object({
        templates_dir: z.string().min(1).default('.sidra/templates'),
        default_template: z.string().min(1).default('atomic-note'),
        required_yaml: z.array(z.string()).default([]),
        epistemic_stages: z
          .array(z.enum(['seedling', 'budding', 'evergreen', 'published', 'mastered']))
          .default(['seedling', 'budding', 'evergreen']),
        strict_validation: z.boolean().default(false),
      })
      .strict(),
    study_rules: z
      .object({
        enabled: z.boolean().default(false),
        conditioning_mode: z
          .enum(['guided_gate', 'full_guided_gate', 'soft_preview', 'strict_click_block'])
          .default('full_guided_gate'),
        max_files_per_submission: z.number().int().positive().default(3),
        auto_collapse_locked_branches: z.boolean().default(true),
        hierarchy: z
          .array(z.enum(['falsafah', 'kurikulum', 'silabus', 'rps', 'instruksi']))
          .default(['falsafah', 'kurikulum', 'silabus', 'rps', 'instruksi']),
        time_window: z.string().default('08:00-22:00 WIB · Minggu 1-14'),
        zen_focus_mode: z.boolean().default(false),
        require_prerequisite_quiz: z.boolean().default(true),
        enforce_sequential_rps: z.boolean().default(true),
      })
      .strict(),
    recommended_extensions: z.array(z.string()).default([]),
  })
  .strict();

export type VaultManifestV4 = z.infer<typeof vaultManifestV4Schema>;
export type SidraConfigV4 = VaultManifestV4;

export function buildDefaultVaultManifestV4(params: {
  vaultId: string;
  name: string;
  primaryMode?: VaultManifestV4['mode']['primary_mode'];
  defaultDeepExplorerView?: DeepExplorerViewKind;
  presetOrigin?: PresetOrigin;
  activePresetId?: string;
  defaultTemplate?: string;
  defaultLicense?: string;
  strictValidation?: boolean;
}): VaultManifestV4 {
  const primaryMode = params.primaryMode ?? 'freeform';
  const isStudy = primaryMode === 'academy' || primaryMode === 'study';
  return {
    meta: {
      schema_version: 4,
      vault_id: params.vaultId,
      name: params.name,
      version: '4.0.0',
      config_path: '.sidra/config.json',
      sdk: '@sidra/sdk',
      default_license: params.defaultLicense ?? 'CC BY-SA 4.0',
    },
    mode: {
      primary_mode: primaryMode,
      starter_id: params.activePresetId ?? `core-${primaryMode}`,
      preset_origin: params.presetOrigin ?? 'core_preset',
    },
    canvas_defaults: {
      layout: primaryMode === 'freeform' ? 'free-force' : 'deterministic',
      solver: isStudy ? 'skill-tree' : primaryMode === 'studio' ? 'timeline' : primaryMode === 'atlas' ? 'argument-map' : 'mindmap',
      connector_style: 'bezier',
      hide_orphans: false,
      repulsion_force: 240,
      link_distance: 110,
      center_gravity: 0.35,
      velocity_decay: 0.3,
      alpha_decay: 0.02,
      node_render_limit: 400,
      label_fade_threshold: 0.65,
      cluster_colors_enabled: true,
      branch_color_coding: true,
      branch_spacing_px: 48,
      keyboard_shortcuts_enabled: true,
    },
    views_defaults: {
      default_explorer_view: params.defaultDeepExplorerView ?? 'graph',
      default_group_by: isStudy ? 'hierarchy' : 'backlinks',
      restructure_mode: 'virtual_grouping',
      default_depth: 3,
      branch_filter: 'all',
      show_orphans: primaryMode === 'freeform',
    },
    schema: {
      templates_dir: '.sidra/templates',
      default_template: params.defaultTemplate ?? (isStudy ? 'modul-silabus' : 'atomic-note'),
      required_yaml: isStudy
        ? ['lms_role', 'prerequisites', 'estimated_minutes', 'visibility']
        : ['epistemic_status', 'structure_class', 'license', 'visibility'],
      epistemic_stages: ['seedling', 'budding', 'evergreen', 'published', 'mastered'],
      strict_validation: params.strictValidation ?? true,
    },
    study_rules: {
      enabled: isStudy,
      conditioning_mode: 'full_guided_gate',
      max_files_per_submission: 3,
      auto_collapse_locked_branches: true,
      hierarchy: ['falsafah', 'kurikulum', 'silabus', 'rps', 'instruksi'],
      time_window: '08:00-22:00 WIB · Minggu 1-14',
      zen_focus_mode: isStudy,
      require_prerequisite_quiz: true,
      enforce_sequential_rps: true,
    },
    recommended_extensions: [],
  };
}
