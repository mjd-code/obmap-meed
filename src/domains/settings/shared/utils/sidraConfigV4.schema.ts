/**
 * Canonical 4-Scope Config & Vault Manifest Schema v4 (`ADR-0026`).
 *
 * Scope A — UserPreferences (`SidraConfigDB` + `user_settings`, never forked)
 * Scope B — VaultManifestV4 (`.sidra/config.json`, portable Zod Schema v4)
 * Scope C — Volatile & Runtime State (`.sidra/workspace-state.json`, `.sidra/mindmap-layout.json`, `SidraAssetsDB.plugin_kv`)
 * Scope D — Server-Authoritative Policy (Postgres RLS + runtime overlay, never serialized into `.sidra/config.json`)
 */

import { z } from 'zod';
import type {
  AppLocale,
  InterfaceProfileId,
  SettingsTier,
} from '@/global/types/domainContracts';
import {
  ACADEMY_CONDITIONING_MODES,
  buildDefaultVaultManifestV4,
  normalizeConditioningMode,
  normalizeWorkspaceModeId,
  vaultManifestV4Schema,
  type AcademyConditioningMode,
  type SidraConfigV4,
  type StudyConditioningModeInput,
  type VaultManifestV4,
} from '@/global/config/vaultManifestV4';

export {
  ACADEMY_CONDITIONING_MODES,
  buildDefaultVaultManifestV4,
  normalizeConditioningMode,
  normalizeWorkspaceModeId,
  vaultManifestV4Schema,
  type AcademyConditioningMode,
  type AppLocale,
  type InterfaceProfileId,
  type SettingsTier,
  type SidraConfigV4,
  type StudyConditioningModeInput,
  type VaultManifestV4,
};

export const CANONICAL_THEME_PRESET_IDS = [
  'sidra-midnight',
  'obsidian-oled',
  'daylight-paper',
  'warm-sepia',
  'nord-scholar',
  'high-contrast-aaa',
] as const;

export type WorkspaceModeId = 'freeform' | 'atlas' | 'studio' | 'study' | 'academy';
export type WorkspaceModeCatalogId = WorkspaceModeId | 'scholar';
export type DeepExplorerViewKind = 'graph' | 'diagram' | 'table' | 'cards' | 'tree';
export type ReorganizeBy = 'hierarchy' | 'properties' | 'tags' | 'backlinks' | 'keywords';
export type RestructureMode = 'virtual_grouping' | 'physical_file_sync';
export type LegacyRestructureMode = RestructureMode | 'physical_sync';

export function normalizeRestructureMode(mode: LegacyRestructureMode): RestructureMode {
  return mode === 'physical_sync' ? 'physical_file_sync' : mode;
}

export type CanvasLayoutKind = 'free-force' | 'deterministic';
export type GraphSolverKind = 'mindmap' | 'fishbone' | 'timeline' | 'argument-map' | 'skill-tree';
export type PresentationLens = 'atlas' | 'publication' | 'course' | 'template';
export type PresetOrigin = 'core_preset' | 'user_custom' | 'community_preset';
export type PublishVisibility = 'public_listed' | 'public_unlisted' | 'shared' | 'private';
export type ShareStudioSubTab = 'publish' | 'collaborate' | 'versions';
export type TargetScopeMode = 'vault' | 'node';
export type CollaboratorRole =
  | 'viewer'
  | 'commenter'
  | 'contributor'
  | 'editor'
  | 'admin'
  | 'guest'
  | 'student'
  | 'teacher'
  | 'institution_admin';
export type AcademyNodeLevel = 'falsafah' | 'kurikulum' | 'silabus' | 'rps' | 'instruksi';
export type PortfolioStudyStage = 'seedling' | 'budding' | 'evergreen' | 'published' | 'mastered';
export type LmsNodeStatus = 'locked' | 'available' | 'mastered';
export type AppThemeId = (typeof CANONICAL_THEME_PRESET_IDS)[number] | (string & {});
export type ExploreDensityId = 'compact' | 'comfortable' | 'spacious';
export type ProfileHeaderDisplayId = 'full_banner' | 'compact_card' | 'minimal';
export type EditorKeybindingMode = 'default' | 'vim' | 'emacs';
export type AiProviderId = 'ollama' | 'webllm' | 'byok';
export type AiPersonaId = 'academic_editor' | 'socratic_reviewer' | 'concise_summarizer';
export type ConnectorStyleId = 'bezier' | 'orthogonal' | 'straight';
export type BackupScheduleFrequency = 'manual' | 'hourly' | 'daily' | 'weekly';

/** Maps any legacy theme enum to canonical theme preset IDs; passes custom IDs through. */
export function canonicalizeThemeId(id?: string): string {
  switch (id) {
    case 'obsidian_dark':
      return 'sidra-midnight';
    case 'calm_daylight':
      return 'daylight-paper';
    case 'high_contrast_scholar':
      return 'high-contrast-aaa';
    default:
      return id && id.trim().length > 0 ? id.trim() : 'sidra-midnight';
  }
}

export const importedFontRecordSchema = z.object({
  id: z.string().min(1),
  family: z.string().min(1),
  file_path: z.string().min(1),
  sha256: z.string().min(1),
  format: z.enum(['woff2', 'ttf', 'otf']),
  weight: z.string().min(1).default('400'),
  style: z.enum(['normal', 'italic']).default('normal'),
  size_bytes: z.number().int().positive(),
  sync_private: z.boolean().default(false),
});

export type ImportedFontRecord = z.infer<typeof importedFontRecordSchema>;

export const customThemeDefinitionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().default(''),
  mode: z.enum(['dark', 'light']),
  base_preset: z.string().min(1).default('sidra-midnight'),
  colors: z.record(z.string(), z.string()),
  token_overrides: z.record(z.string(), z.string()).optional(),
});

export type CustomThemeDefinition = z.infer<typeof customThemeDefinitionSchema>;

export const snippetFileRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  path: z.string().min(1),
  enabled: z.boolean().default(true),
  priority: z.number().int().default(0),
});

export type SnippetFileRecord = z.infer<typeof snippetFileRecordSchema>;

export const appearancePreferencesSchema = z.object({
  theme: z.string().min(1),
  mode: z.enum(['system', 'light', 'dark']).default('dark'),
  token_overrides: z.record(z.string(), z.string()).default({}),
  custom_themes: z.array(customThemeDefinitionSchema).default([]),
  fonts: z.object({
    slots: z.object({
      ui: z.string().min(1),
      prose: z.string().min(1),
      heading: z.string().min(1),
      mono: z.string().min(1),
      graph: z.string().min(1),
    }),
    imported: z.array(importedFontRecordSchema).default([]),
    ui_scale: z.number().min(0.75).max(1.5),
    prose_size_px: z.number().min(10).max(32),
    line_height: z.number().min(1.1).max(2.4),
    letter_spacing_em: z.number().min(-0.1).max(0.25),
    readable_width_ch: z.number().int().min(40).max(140),
  }),
  snippets: z.object({
    enabled: z.array(z.string()).default([]),
    files: z.array(snippetFileRecordSchema).default([]),
    inline_css: z.string().default(''),
  }),
  layout: z.object({
    density: z.enum(['compact', 'comfortable', 'spacious']),
    radius_preset: z.enum(['sharp', 'subtle', 'rounded', 'soft']),
  }),
  chrome: z.object({
    desktop: z.object({
      topbar_mode: z.enum(['full', 'compact', 'auto-hide', 'hidden']),
      ribbon_position: z.enum(['left', 'right', 'top', 'bottom', 'hidden']),
      ribbon_order: z.array(z.string()),
      ribbon_hidden: z.array(z.string()),
      status_bar_position: z.enum(['bottom', 'top', 'floating', 'hidden']),
      status_bar_order: z
        .array(z.string())
        .default(['notice-timelapse', 'word-count', 'active-mode-preset', 'save-status', 'network-status']),
      status_bar_hidden: z.array(z.string()),
      tab_bar_position: z.enum(['top', 'bottom', 'adaptive', 'hidden']),
      tab_style: z.enum(['classic', 'minimal', 'pills', 'stacked']),
      left_dock_panels: z.array(z.string()),
      right_dock_panels: z.array(z.string()),
    }),
    mobile: z.object({
      topbar_mode: z.enum(['full', 'compact', 'auto-hide', 'hidden']),
      tab_bar_position: z.enum(['top', 'bottom', 'adaptive', 'hidden']),
      status_bar_position: z.enum(['bottom', 'top', 'floating', 'hidden']),
    }),
  }),
  explore_card_density: z.enum(['compact', 'comfortable', 'spacious']),
  profile_header_display: z.enum(['full_banner', 'compact_card', 'minimal']),
  accessibility: z.object({
    reduced_motion: z.boolean(),
    high_contrast: z.boolean(),
    glass_effects: z.boolean().default(true),
    screen_reader_hints: z.boolean(),
    colorblind_preview: z.enum(['none', 'protanopia', 'deuteranopia', 'tritanopia']).default('none'),
    loader_style: z.enum(['lottie', 'progression']).default('lottie'),
  }),
  editor: z.object({
    default_view_mode: z.enum(['reading', 'live', 'source']).default('reading'),
    layout_width: z.enum(['readable', 'wide']).default('readable'),
    double_click_to_edit: z.boolean().default(true),
    show_reading_progress: z.boolean().default(true),
    show_reading_meta: z.boolean().default(true),
    font_family: z.string().min(1),
    font_size_px: z.number().min(10).max(32),
    line_height: z.number().min(1.1).max(2.4),
    max_line_width_ch: z.number().int().min(40).max(160),
    limit_content_width: z.boolean().default(true),
    show_line_numbers: z.boolean().default(false),
    highlight_active_line: z.boolean().default(true),
    highlight_selection_matches: z.boolean().default(true),
    line_wrapping: z.boolean().default(true),
    indent_unit: z.number().int().min(1).max(8).default(2),
    tab_indents: z.boolean().default(true),
    auto_pair_brackets: z.boolean(),
    bracket_matching: z.boolean().default(true),
    indent_on_input: z.boolean().default(true),
    spellcheck: z.boolean(),
    auto_save_delay_ms: z.number().int().min(100).max(10000).default(800),
    keybindings: z.enum(['default', 'vim', 'emacs']),
    suggestions: z.object({
      enabled: z.boolean().default(true),
      activate_on_typing: z.boolean().default(true),
      wikilinks: z.boolean().default(true),
      tags: z.boolean().default(true),
      properties: z.boolean().default(true),
      slash_commands: z.boolean().default(true),
    }),
    toolbar: z.object({
      show_toolbar: z.boolean().default(true),
      show_properties: z.boolean().default(true),
      show_word_count: z.boolean().default(true),
      groups: z.object({
        format: z.boolean().default(true),
        headings: z.boolean().default(true),
        blocks: z.boolean().default(true),
        insert: z.boolean().default(true),
      }),
    }),
  }),
  writing_assistant: z.object({
    enabled: z.boolean(),
    provider: z.enum(['ollama', 'webllm', 'byok']),
    persona: z.enum(['academic_editor', 'socratic_reviewer', 'concise_summarizer']),
  }),
  markdown_toolbar: z.object({
    floating_formatting_toolbar: z.boolean(),
    slash_commands: z.boolean(),
  }),
  system_sync: z.object({
    offline_cache_enabled: z.boolean(),
    auto_sync_interval_sec: z.number().int().min(5).max(3600),
  }),
});

export type AppearanceConfigBlock = z.infer<typeof appearancePreferencesSchema>;

/** Scope A — Global User & Device Preferences (never part of Vault Manifest, never forked). */
export const userPreferencesSchema = z.object({
  schema_version: z.literal(4).default(4),
  appearance: appearancePreferencesSchema,
  hotkeys: z.record(z.string(), z.string()).default({}),
  safe_mode: z.boolean().default(false),
  locale: z.enum(['en', 'id']).default('en'),
  settingsTier: z.enum(['essentials', 'advanced']).default('essentials'),
  interfaceProfile: z.enum(['minimal', 'balanced', 'pro', 'custom']).default('balanced'),
  offerWorkspaceSetupOnNewVault: z.boolean().default(true),
});

export type UserPreferences = z.infer<typeof userPreferencesSchema>;

export interface PublishingRuntimeBlock {
  default_lens: PresentationLens;
  visibility: PublishVisibility;
  license: string;
  allow_citation: boolean;
  allow_fork: boolean;
  node_overrides: Record<
    string,
    {
      visibility: PublishVisibility;
      lens?: PresentationLens;
    }
  >;
}

export interface AccessRuntimeBlock {
  default_scope: TargetScopeMode;
  owner_handle: string;
  role_matrix: CollaboratorRole[];
  auto_backup_schedule: BackupScheduleFrequency;
}

export interface RuntimeScopeDOverlay {
  publishing: PublishingRuntimeBlock;
  access: AccessRuntimeBlock;
}

/**
 * In-memory composed view projecting Scope A + Scope B + Scope D runtime overlay
 * to domain consumers without polluting `.sidra/config.json`.
 */
export interface EffectiveRuntimeConfig {
  meta: VaultManifestV4['meta'];
  mode: {
    primary_mode: VaultManifestV4['mode']['primary_mode'];
    starter_id: string;
    active_preset_id: string;
    preset_origin: PresetOrigin;
  };
  canvas_defaults: VaultManifestV4['canvas_defaults'];
  views_defaults: VaultManifestV4['views_defaults'];
  deep_explorer: {
    default_view: DeepExplorerViewKind;
    reorganize_by: ReorganizeBy;
    restructure_mode: RestructureMode;
    default_depth: number;
    branch_filter: string;
    show_orphans: boolean;
  };
  appearance: AppearanceConfigBlock;
  visual_engine: {
    graph_mode: {
      repulsion_force: number;
      link_distance: number;
      center_gravity: number;
      velocity_decay: number;
      alpha_decay: number;
      node_render_limit: number;
      label_fade_threshold: number;
      cluster_colors_enabled: boolean;
      hide_orphan_nodes: boolean;
    };
    deterministic_solvers: {
      default_solver: GraphSolverKind;
      connector_style: ConnectorStyleId;
      branch_color_coding: boolean;
      branch_spacing_px: number;
      keyboard_shortcuts_enabled: boolean;
    };
  };
  schema: {
    templates_dir: string;
    default_template: string;
    required_yaml: string[];
    epistemic_stages: PortfolioStudyStage[];
    strict_validation: boolean;
    strict_frontmatter_validation: boolean;
  };
  study_rules: VaultManifestV4['study_rules'];
  academy: {
    enabled: boolean;
    hierarchy: AcademyNodeLevel[];
    max_files_per_submission: number;
    time_window: string;
    zen_focus_mode: boolean;
    require_prerequisite_quiz: boolean;
    conditioning_mode: AcademyConditioningMode;
    auto_collapse_locked_branches: boolean;
    enforce_sequential_rps: boolean;
  };
  publishing: PublishingRuntimeBlock;
  access: AccessRuntimeBlock;
  extensions: {
    sdk_package: '@sidra/sdk';
    enabled: string[];
    safe_mode: boolean;
    hotkeys: Record<string, string>;
    plugin_configs: Record<string, Record<string, unknown>>;
    community_presets: string[];
  };
  recommended_extensions: string[];
  locale: AppLocale;
  settingsTier: SettingsTier;
  interfaceProfile: InterfaceProfileId;
}

export type PresetCatalogGroup = 'built_in' | 'user_custom' | 'community';

export interface WorkspacePresetPatch {
  primaryMode: WorkspaceModeId;
  presetOrigin: PresetOrigin;
  defaultView: DeepExplorerViewKind;
  reorganizeBy: ReorganizeBy;
  restructureMode: RestructureMode;
  defaultSolver: GraphSolverKind;
  connectorStyle: ConnectorStyleId;
  hideOrphanNodes: boolean;
  theme?: AppThemeId;
  aiAssistantEnabled?: boolean;
  defaultLens: PresentationLens;
  academyEnabled: boolean;
  zenFocusMode: boolean;
  defaultTemplate: string;
  requiredYaml?: string[];
  strictValidation?: boolean;
}

export interface WorkspacePresetEntry {
  id: string;
  name: string;
  group: PresetCatalogGroup;
  primaryMode: WorkspaceModeCatalogId;
  origin: PresetOrigin;
  authorHandle: string;
  description: string;
  badge?: string;
  previewOnly?: boolean;
  isDefault?: boolean;
  configPatch: WorkspacePresetPatch;
}

export interface PresetImpactDiffItem {
  path: string;
  label: string;
  before: string;
  after: string;
  severity: 'info' | 'layout' | 'schema';
}

export const DEFAULT_APPEARANCE_CONFIG_V4: AppearanceConfigBlock = {
  theme: 'sidra-midnight',
  mode: 'dark',
  token_overrides: {},
  custom_themes: [],
  fonts: {
    slots: {
      ui: 'Plus Jakarta Sans',
      prose: 'Inter',
      heading: 'Plus Jakarta Sans',
      mono: 'JetBrains Mono',
      graph: 'Inter',
    },
    imported: [],
    ui_scale: 1,
    prose_size_px: 16,
    line_height: 1.65,
    letter_spacing_em: 0,
    readable_width_ch: 68,
  },
  snippets: {
    enabled: [],
    files: [],
    inline_css: '',
  },
  layout: {
    density: 'comfortable',
    radius_preset: 'rounded',
  },
  chrome: {
    desktop: {
      topbar_mode: 'full',
      ribbon_position: 'left',
      ribbon_order: ['files', 'vcs', 'canvas', 'explorer', 'settings'],
      ribbon_hidden: [],
      status_bar_position: 'bottom',
      status_bar_order: ['notice-timelapse', 'word-count', 'active-mode-preset', 'save-status', 'network-status'],
      status_bar_hidden: [],
      tab_bar_position: 'top',
      tab_style: 'classic',
      left_dock_panels: ['files'],
      right_dock_panels: ['vcs', 'backlinks', 'outline', 'settings'],
    },
    mobile: {
      topbar_mode: 'compact',
      tab_bar_position: 'bottom',
      status_bar_position: 'top',
    },
  },
  explore_card_density: 'comfortable',
  profile_header_display: 'full_banner',
  accessibility: {
    reduced_motion: false,
    high_contrast: false,
    glass_effects: true,
    screen_reader_hints: true,
    colorblind_preview: 'none',
    loader_style: 'lottie',
  },
  editor: {
    default_view_mode: 'reading',
    layout_width: 'readable',
    double_click_to_edit: true,
    show_reading_progress: true,
    show_reading_meta: true,
    font_family: 'sans',
    font_size_px: 15,
    line_height: 1.7,
    max_line_width_ch: 72,
    limit_content_width: true,
    show_line_numbers: false,
    highlight_active_line: true,
    highlight_selection_matches: true,
    line_wrapping: true,
    indent_unit: 2,
    tab_indents: true,
    auto_pair_brackets: true,
    bracket_matching: true,
    indent_on_input: true,
    spellcheck: false,
    auto_save_delay_ms: 800,
    keybindings: 'default',
    suggestions: {
      enabled: true,
      activate_on_typing: true,
      wikilinks: true,
      tags: true,
      properties: true,
      slash_commands: true,
    },
    toolbar: {
      show_toolbar: true,
      show_properties: true,
      show_word_count: true,
      groups: {
        format: true,
        headings: true,
        blocks: true,
        insert: true,
      },
    },
  },
  writing_assistant: { enabled: true, provider: 'ollama', persona: 'academic_editor' },
  markdown_toolbar: { floating_formatting_toolbar: true, slash_commands: true },
  system_sync: { offline_cache_enabled: true, auto_sync_interval_sec: 30 },
};

export function buildDefaultUserPreferences(
  overrides?: Partial<Omit<UserPreferences, 'appearance'>> & {
    appearance?: Partial<AppearanceConfigBlock>;
  },
): UserPreferences {
  const appearance: AppearanceConfigBlock = {
    ...structuredClone(DEFAULT_APPEARANCE_CONFIG_V4),
    ...(overrides?.appearance ?? {}),
  };
  return {
    schema_version: 4,
    appearance,
    hotkeys: structuredClone(overrides?.hotkeys ?? {}),
    safe_mode: overrides?.safe_mode ?? false,
    locale: overrides?.locale ?? 'en',
    settingsTier: overrides?.settingsTier ?? 'essentials',
    interfaceProfile: overrides?.interfaceProfile ?? 'balanced',
    offerWorkspaceSetupOnNewVault: overrides?.offerWorkspaceSetupOnNewVault ?? true,
  };
}

export function deriveDefaultPresentationLens(primaryMode: VaultManifestV4['mode']['primary_mode']): PresentationLens {
  if (primaryMode === 'academy' || primaryMode === 'study') return 'course';
  if (primaryMode === 'studio') return 'publication';
  return 'atlas';
}

export function buildDefaultRuntimeOverlay(params: {
  primaryMode?: VaultManifestV4['mode']['primary_mode'];
  lens?: PresentationLens;
  visibility?: PublishVisibility;
  license?: string;
  ownerHandle?: string;
}): RuntimeScopeDOverlay {
  const mode = params.primaryMode ?? 'freeform';
  return {
    publishing: {
      default_lens: params.lens ?? deriveDefaultPresentationLens(mode),
      visibility: params.visibility ?? 'public_listed',
      license: params.license ?? 'CC BY-SA 4.0',
      allow_citation: true,
      allow_fork: true,
      node_overrides: {},
    },
    access: {
      default_scope: 'vault',
      owner_handle: params.ownerHandle ?? '@sidra.owner',
      role_matrix: ['viewer', 'commenter', 'contributor', 'editor', 'admin', 'student', 'teacher'],
      auto_backup_schedule: 'daily',
    },
  };
}

export function composeEffectiveRuntimeConfig(
  manifest: VaultManifestV4,
  prefs: UserPreferences,
  overlay?: Partial<RuntimeScopeDOverlay>,
): EffectiveRuntimeConfig {
  const defaultOverlay = buildDefaultRuntimeOverlay({
    primaryMode: manifest.mode.primary_mode,
    license: manifest.meta.default_license,
  });
  const publishing: PublishingRuntimeBlock = {
    ...defaultOverlay.publishing,
    ...(overlay?.publishing ?? {}),
    node_overrides: {
      ...(overlay?.publishing?.node_overrides ?? {}),
    },
  };
  const access: AccessRuntimeBlock = {
    ...defaultOverlay.access,
    ...(overlay?.access ?? {}),
  };

  return {
    meta: manifest.meta,
    mode: {
      primary_mode: manifest.mode.primary_mode,
      starter_id: manifest.mode.starter_id,
      active_preset_id: manifest.mode.starter_id,
      preset_origin: manifest.mode.preset_origin,
    },
    canvas_defaults: manifest.canvas_defaults,
    views_defaults: manifest.views_defaults,
    deep_explorer: {
      default_view: manifest.views_defaults.default_explorer_view,
      reorganize_by: manifest.views_defaults.default_group_by,
      restructure_mode: manifest.views_defaults.restructure_mode,
      default_depth: manifest.views_defaults.default_depth,
      branch_filter: manifest.views_defaults.branch_filter,
      show_orphans: manifest.views_defaults.show_orphans,
    },
    appearance: prefs.appearance,
    visual_engine: {
      graph_mode: {
        repulsion_force: manifest.canvas_defaults.repulsion_force,
        link_distance: manifest.canvas_defaults.link_distance,
        center_gravity: manifest.canvas_defaults.center_gravity,
        velocity_decay: manifest.canvas_defaults.velocity_decay,
        alpha_decay: manifest.canvas_defaults.alpha_decay,
        node_render_limit: manifest.canvas_defaults.node_render_limit,
        label_fade_threshold: manifest.canvas_defaults.label_fade_threshold,
        cluster_colors_enabled: manifest.canvas_defaults.cluster_colors_enabled,
        hide_orphan_nodes: manifest.canvas_defaults.hide_orphans,
      },
      deterministic_solvers: {
        default_solver: manifest.canvas_defaults.solver,
        connector_style: manifest.canvas_defaults.connector_style,
        branch_color_coding: manifest.canvas_defaults.branch_color_coding,
        branch_spacing_px: manifest.canvas_defaults.branch_spacing_px,
        keyboard_shortcuts_enabled: manifest.canvas_defaults.keyboard_shortcuts_enabled,
      },
    },
    schema: {
      templates_dir: manifest.schema.templates_dir,
      default_template: manifest.schema.default_template,
      required_yaml: manifest.schema.required_yaml,
      epistemic_stages: manifest.schema.epistemic_stages,
      strict_validation: manifest.schema.strict_validation,
      strict_frontmatter_validation: manifest.schema.strict_validation,
    },
    study_rules: manifest.study_rules,
    academy: {
      enabled: manifest.study_rules.enabled,
      hierarchy: manifest.study_rules.hierarchy,
      max_files_per_submission: manifest.study_rules.max_files_per_submission,
      time_window: manifest.study_rules.time_window,
      zen_focus_mode: manifest.study_rules.zen_focus_mode,
      require_prerequisite_quiz: manifest.study_rules.require_prerequisite_quiz,
      conditioning_mode: normalizeConditioningMode(manifest.study_rules.conditioning_mode),
      auto_collapse_locked_branches: manifest.study_rules.auto_collapse_locked_branches,
      enforce_sequential_rps: manifest.study_rules.enforce_sequential_rps,
    },
    publishing,
    access,
    extensions: {
      sdk_package: '@sidra/sdk',
      enabled: manifest.recommended_extensions,
      safe_mode: prefs.safe_mode,
      hotkeys: prefs.hotkeys,
      plugin_configs: {},
      community_presets: [],
    },
    recommended_extensions: manifest.recommended_extensions,
    locale: prefs.locale,
    settingsTier: prefs.settingsTier,
    interfaceProfile: prefs.interfaceProfile,
  };
}
