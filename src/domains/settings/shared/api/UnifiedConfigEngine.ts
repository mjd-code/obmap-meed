/**
 * UnifiedConfigEngine — Single active configuration engine coordinating the 4 Scopes (`ADR-0026`):
 * - Scope A: `useUserPreferencesStore` (`appearance`, `fonts`, `accessibility`, `hotkeys`, `safe_mode`, `chrome`, `locale`, `settingsTier`)
 * - Scope B: Portable Vault Manifest `.sidra/config.json` (Schema v4 Zod)
 * - Scope C: Volatile/Runtime State (`workspace-state.json`, `mindmap-layout.json`, `SidraAssetsDB.plugin_kv`)
 * - Scope D: Server-Authoritative Policy Overlay (`publishing`, `access`)
 *
 * Also owns the canonical 6-layer cascading resolver (`system -> org_policy -> vault -> user -> leaf -> session`).
 */

import {
  CONFIG_LAYER_PRIORITY,
  type ConfigLayer,
  type OrgPolicyLockEntry,
  type OrgPolicyLockMap,
  type ResolvedConfigEntry,
} from '@/domains/settings/shared/utils/config.types';
import {
  migrateConfigV3ToV4,
  normalizeToVaultManifestV4,
} from '@/domains/settings/shared/utils/configMigratorV3ToV4';
import type { SidraConfigV3 } from '@/domains/settings/shared/utils/sidraConfigV3.schema';
import {
  buildDefaultRuntimeOverlay,
  buildDefaultUserPreferences,
  buildDefaultVaultManifestV4,
  canonicalizeThemeId,
  composeEffectiveRuntimeConfig,
  DEFAULT_APPEARANCE_CONFIG_V4,
  normalizeConditioningMode,
  vaultManifestV4Schema,
  type CustomThemeDefinition,
  type EffectiveRuntimeConfig,
  type RuntimeScopeDOverlay,
  type UserPreferences,
  type VaultManifestV4,
} from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import { resolveThemePreset, type ThemePresetId } from '@/domains/settings/shared/utils/themePresets';
import type { BranchLineStyle, LayoutMode } from '@/global/types/graph.types';
import {
  subscribeUserPreferences,
  useUserPreferencesStore,
} from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { sidraAssetsDB } from '@/domains/vault/shared/api/SidraAssetsDB';
import {
  SIDRA_CONFIG_REL_PATH,
  sidraBundleService,
} from '@/domains/vault/shared/api/SidraBundleService';
import { SIDRA_STORAGE_KEYS } from '@/global/utils/storageKeyMigrator';
import { registerDomainPort } from '@/global/utils/domainPorts';

export interface UnifiedThemeColors {
  primary: string;
  accent: string;
  background: string;
  foreground: string;
  nodeGlow: string;
  linkColor: string;
  canvasBackground: string;
  folderNodeColor: string;
  fileNodeColor: string;
}

export interface UnifiedPhysicsSettings {
  chargeStrength: number;
  linkDistance: number;
  velocityDecay: number;
  alphaDecay: number;
}

export interface UnifiedAppearanceSnapshot {
  presetId: ThemePresetId;
  mode: 'system' | 'light' | 'dark';
  typography: {
    uiFont: string;
    proseFont: string;
    headingFont: string;
    monoFont: string;
    graphFont: string;
    displayFont: string;
    uiScale: number;
    proseSize: number;
    lineHeight: number;
    letterSpacing: number;
    readableWidth: number;
  };
  layout: {
    density: 'compact' | 'comfortable' | 'spacious';
    radiusPreset: 'sharp' | 'subtle' | 'rounded' | 'soft';
    showStatusBar: boolean;
    ribbonPosition: 'left' | 'right';
  };
  motion: {
    reducedMotion: boolean;
    glassEffects: boolean;
    colorblindPreview: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
    loaderStyle: 'lottie' | 'progression';
  };
  tokenOverrides?: Record<string, string>;
  customThemes?: CustomThemeDefinition[];
}

export interface ThemeBridgePayload {
  theme: {
    colors: UnifiedThemeColors;
    physics: UnifiedPhysicsSettings;
  };
  appearance: UnifiedAppearanceSnapshot;
  customCssSnippet: string;
}

export interface EditorBridgePayload {
  appearance: {
    fontFamily: string;
    fontSize: number;
    lineHeight: number;
    contentWidth: number;
    limitContentWidth: boolean;
    layoutWidth: 'readable' | 'wide';
    showReadingProgress: boolean;
    showReadingMeta: boolean;
    showLineNumbers: boolean;
    highlightActiveLine: boolean;
    highlightSelectionMatches: boolean;
  };
  behavior: {
    defaultViewMode: 'reading' | 'live' | 'source';
    doubleClickToEdit: boolean;
    lineWrapping: boolean;
    indentUnit: number;
    tabIndents: boolean;
    autoCloseBrackets: boolean;
    bracketMatching: boolean;
    indentOnInput: boolean;
    spellcheck: boolean;
    autoSaveDelay: number;
  };
  suggestions: {
    enabled: boolean;
    activateOnTyping: boolean;
    wikilinks: boolean;
    tags: boolean;
    properties: boolean;
    slashCommands: boolean;
  };
  toolbar: {
    showToolbar: boolean;
    floatingToolbar: boolean;
    showProperties: boolean;
    showWordCount: boolean;
    groups: {
      format: boolean;
      headings: boolean;
      blocks: boolean;
      insert: boolean;
    };
  };
}

export interface ThemePatchFromStore {
  colorsPatch?: Partial<UnifiedThemeColors>;
  clearCoreColorOverrides?: boolean;
  physicsPatch?: Partial<UnifiedPhysicsSettings>;
  presetId?: ThemePresetId;
  mode?: 'system' | 'light' | 'dark';
  typographyPatch?: Partial<UnifiedAppearanceSnapshot['typography']>;
  layoutPatch?: Partial<UnifiedAppearanceSnapshot['layout']>;
  motionPatch?: Partial<UnifiedAppearanceSnapshot['motion']>;
  customCssSnippet?: string;
  resetAllAppearance?: boolean;
}

export interface EditorPatchFromStore {
  appearancePatch?: Partial<EditorBridgePayload['appearance']>;
  behaviorPatch?: Partial<EditorBridgePayload['behavior']>;
  suggestionsPatch?: Partial<EditorBridgePayload['suggestions']>;
  toolbarPatch?: Partial<Omit<EditorBridgePayload['toolbar'], 'groups'>>;
  toolbarGroupPatch?: { group: keyof EditorBridgePayload['toolbar']['groups']; enabled: boolean };
  resetAllEditor?: boolean;
}

export interface GraphBridgePayload {
  modeSignature: string;
  layoutMode: LayoutMode;
  branchLineStyle: BranchLineStyle;
  curvature: number;
  hideOrphanNodes: boolean;
  forces: {
    chargeStrength: number;
    linkDistance: number;
    velocityDecay: number;
    alphaDecay: number;
  };
}

export interface SchemaBridgePayload {
  strictMode: boolean;
  requiredYaml: string[];
  defaultTemplate: string;
}

type SidraConfigBridgeFn = (
  vaultId: string,
  vaultName: string,
  manifest: VaultManifestV4,
  effectiveConfig: EffectiveRuntimeConfig,
) => void;
type ThemeBridgeFn = (payload: ThemeBridgePayload) => void;
type EditorBridgeFn = (payload: EditorBridgePayload) => void;
type GraphBridgeFn = (payload: GraphBridgePayload) => void;
type SchemaBridgeFn = (payload: SchemaBridgePayload) => void;

const DEFAULT_VAULT_ID = 'local-default';
const DEFAULT_VAULT_NAME = 'Sidra Vault';

const DEAD_SPLIT_BRAIN_KEYS = ['app-theme', 'editor-settings', 'workspace-layout', 'ui-storage'];

export function purgeDeadSplitBrainKeys(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    for (const key of DEAD_SPLIT_BRAIN_KEYS) {
      localStorage.removeItem(key);
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('sidra-vault-config-v2:')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    /* ignore private-mode storage failures */
  }
}

/**
 * Pure deterministic 6-layer cascading config resolver (`ADR-0011`, `ADR-0026`):
 * Priority order: 1. system -> 2. org_policy -> 3. vault -> 4. user -> 5. leaf -> 6. session.
 * When `org_policy` is locked by Org/Superadmin, layers 3-6 cannot override it unless
 * the actor holds admin privilege.
 */
export function resolveCascadingConfig<T>(
  layers: Partial<Record<ConfigLayer, T>>,
  orgLock?: OrgPolicyLockEntry<T>,
  isActorAdmin = false,
): ResolvedConfigEntry<T> {
  const effective: Partial<Record<ConfigLayer, T>> = { ...layers };
  if (orgLock && orgLock.value !== undefined) {
    effective.org_policy = orgLock.value;
  }
  let value = effective.system as T;
  let sourceLayer: ConfigLayer = 'system';
  for (const layer of CONFIG_LAYER_PRIORITY) {
    if (effective[layer] !== undefined) {
      value = effective[layer] as T;
      sourceLayer = layer;
    }
  }
  const isLocked = Boolean(orgLock?.locked && orgLock.value !== undefined);
  if (isLocked && !isActorAdmin && orgLock) {
    return { value: orgLock.value, sourceLayer: 'org_policy', isLockedByAdmin: true };
  }
  return { value, sourceLayer, isLockedByAdmin: isLocked };
}

function getNestedValue(obj: unknown, dotPath: string): unknown {
  const parts = dotPath.split('.').filter(Boolean);
  let cursor: unknown = obj;
  for (const part of parts) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}

function setNestedValue(obj: Record<string, unknown>, dotPath: string, value: unknown): void {
  const parts = dotPath.split('.').filter(Boolean);
  if (parts.length === 0) return;
  let cursor: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const next = cursor[key];
    if (!next || typeof next !== 'object' || Array.isArray(next)) {
      cursor[key] = {};
    }
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[parts[parts.length - 1]] = structuredClone(value);
}

const LEGACY_TO_V4_SCOPE_B_PATH: Record<string, string> = {
  'deep_explorer.default_view': 'views_defaults.default_explorer_view',
  'deep_explorer.reorganize_by': 'views_defaults.default_group_by',
  'deep_explorer.restructure_mode': 'views_defaults.restructure_mode',
  'deep_explorer.default_depth': 'views_defaults.default_depth',
  'deep_explorer.branch_filter': 'views_defaults.branch_filter',
  'deep_explorer.show_orphans': 'views_defaults.show_orphans',
  'visual_engine.deterministic_solvers.default_solver': 'canvas_defaults.solver',
  'visual_engine.deterministic_solvers.connector_style': 'canvas_defaults.connector_style',
  'visual_engine.deterministic_solvers.branch_color_coding': 'canvas_defaults.branch_color_coding',
  'visual_engine.deterministic_solvers.branch_spacing_px': 'canvas_defaults.branch_spacing_px',
  'visual_engine.deterministic_solvers.keyboard_shortcuts_enabled': 'canvas_defaults.keyboard_shortcuts_enabled',
  'visual_engine.graph_mode.hide_orphan_nodes': 'canvas_defaults.hide_orphans',
  'visual_engine.graph_mode.repulsion_force': 'canvas_defaults.repulsion_force',
  'visual_engine.graph_mode.link_distance': 'canvas_defaults.link_distance',
  'visual_engine.graph_mode.center_gravity': 'canvas_defaults.center_gravity',
  'visual_engine.graph_mode.velocity_decay': 'canvas_defaults.velocity_decay',
  'visual_engine.graph_mode.alpha_decay': 'canvas_defaults.alpha_decay',
  'visual_engine.graph_mode.node_render_limit': 'canvas_defaults.node_render_limit',
  'visual_engine.graph_mode.label_fade_threshold': 'canvas_defaults.label_fade_threshold',
  'visual_engine.graph_mode.cluster_colors_enabled': 'canvas_defaults.cluster_colors_enabled',
  'schema.strict_frontmatter_validation': 'schema.strict_validation',
  'academy.enabled': 'study_rules.enabled',
  'academy.conditioning_mode': 'study_rules.conditioning_mode',
  'academy.max_files_per_submission': 'study_rules.max_files_per_submission',
  'academy.auto_collapse_locked_branches': 'study_rules.auto_collapse_locked_branches',
  'academy.zen_focus_mode': 'study_rules.zen_focus_mode',
  'mode.active_preset_id': 'mode.starter_id',
};

const SCOPE_B_ROOTS = new Set([
  'meta',
  'mode',
  'canvas_defaults',
  'views_defaults',
  'schema',
  'study_rules',
  'recommended_extensions',
]);

function mapDotPathForManifest(dotPath: string): string | null {
  if (LEGACY_TO_V4_SCOPE_B_PATH[dotPath]) return LEGACY_TO_V4_SCOPE_B_PATH[dotPath];
  const root = dotPath.split('.')[0];
  return SCOPE_B_ROOTS.has(root) ? dotPath : null;
}

export function deriveThemeBridgePayload(config: EffectiveRuntimeConfig): ThemeBridgePayload {
  const app = config.appearance;
  const preset = resolveThemePreset(app.theme, app.custom_themes);
  const overrides = {
    ...(preset.tokenOverrides ?? {}),
    ...(app.token_overrides ?? {}),
  };
  const gm = config.visual_engine.graph_mode;

  const pickColor = (coreKey: keyof UnifiedThemeColors, fallback: string) =>
    overrides[`core.${coreKey}`] ?? fallback;

  return {
    theme: {
      colors: {
        primary: pickColor('primary', preset.colors.primary),
        accent: pickColor('accent', preset.colors.accent),
        background: pickColor('background', preset.colors.background),
        foreground: pickColor('foreground', preset.colors.foreground),
        nodeGlow: pickColor('nodeGlow', preset.colors.nodeGlow),
        linkColor: pickColor('linkColor', preset.colors.linkColor),
        canvasBackground: pickColor('canvasBackground', preset.colors.canvasBackground),
        folderNodeColor: pickColor('folderNodeColor', preset.colors.folderNodeColor),
        fileNodeColor: pickColor('fileNodeColor', preset.colors.fileNodeColor),
      },
      physics: {
        chargeStrength: -Math.abs(gm.repulsion_force),
        linkDistance: gm.link_distance,
        velocityDecay: gm.velocity_decay ?? 0.3,
        alphaDecay: gm.alpha_decay ?? 0.02,
      },
    },
    appearance: {
      presetId: preset.id,
      mode: app.mode,
      typography: {
        uiFont: app.fonts.slots.ui,
        proseFont: app.fonts.slots.prose,
        headingFont: app.fonts.slots.heading,
        monoFont: app.fonts.slots.mono,
        graphFont: app.fonts.slots.graph,
        displayFont: app.fonts.slots.heading,
        uiScale: app.fonts.ui_scale,
        proseSize: app.fonts.prose_size_px,
        lineHeight: app.fonts.line_height,
        letterSpacing: app.fonts.letter_spacing_em,
        readableWidth: app.fonts.readable_width_ch,
      },
      layout: {
        density: app.layout.density,
        radiusPreset: app.layout.radius_preset,
        showStatusBar: app.chrome.desktop.status_bar_position !== 'hidden',
        ribbonPosition: app.chrome.desktop.ribbon_position === 'right' ? 'right' : 'left',
      },
      motion: {
        reducedMotion: app.accessibility.reduced_motion,
        glassEffects: app.accessibility.glass_effects,
        colorblindPreview: app.accessibility.colorblind_preview ?? 'none',
        loaderStyle: app.accessibility.loader_style ?? 'lottie',
      },
      tokenOverrides: overrides,
      customThemes: app.custom_themes,
    },
    customCssSnippet: app.snippets.inline_css,
  };
}

function mapProseFontToEditorFamily(proseFont: string): 'sans' | 'serif' | 'mono' {
  const clean = proseFont.toLowerCase();
  if (clean.includes('mono') || clean.includes('code')) return 'mono';
  if (clean.includes('serif') || clean.includes('newsreader')) return 'serif';
  return 'sans';
}

function mapEditorFamilyToProseFont(family: string, currentProseFont: string): string {
  if (family === 'mono') return 'JetBrains Mono';
  if (family === 'serif') return 'Newsreader';
  if (family === 'sans') {
    return currentProseFont === 'OpenDyslexic' ? 'OpenDyslexic' : 'Inter';
  }
  return family || currentProseFont;
}

export function deriveEditorBridgePayload(config: EffectiveRuntimeConfig): EditorBridgePayload {
  const ed = config.appearance.editor;
  const fonts = config.appearance.fonts;
  return {
    appearance: {
      fontFamily: ed.font_family,
      fontSize: fonts.prose_size_px ?? ed.font_size_px,
      lineHeight: fonts.line_height ?? ed.line_height,
      contentWidth: fonts.readable_width_ch ?? ed.max_line_width_ch,
      limitContentWidth: ed.limit_content_width ?? (ed.layout_width ?? 'readable') === 'readable',
      layoutWidth: ed.layout_width ?? (ed.limit_content_width === false ? 'wide' : 'readable'),
      showReadingProgress: ed.show_reading_progress ?? true,
      showReadingMeta: ed.show_reading_meta ?? true,
      showLineNumbers: ed.show_line_numbers,
      highlightActiveLine: ed.highlight_active_line,
      highlightSelectionMatches: ed.highlight_selection_matches,
    },
    behavior: {
      defaultViewMode: ed.default_view_mode ?? 'reading',
      doubleClickToEdit: ed.double_click_to_edit ?? true,
      lineWrapping: ed.line_wrapping,
      indentUnit: ed.indent_unit,
      tabIndents: ed.tab_indents,
      autoCloseBrackets: ed.auto_pair_brackets,
      bracketMatching: ed.bracket_matching,
      indentOnInput: ed.indent_on_input,
      spellcheck: ed.spellcheck,
      autoSaveDelay: ed.auto_save_delay_ms,
    },
    suggestions: {
      enabled: ed.suggestions.enabled ?? true,
      activateOnTyping: ed.suggestions.activate_on_typing ?? true,
      wikilinks: ed.suggestions.wikilinks ?? true,
      tags: ed.suggestions.tags ?? true,
      properties: ed.suggestions.properties ?? true,
      slashCommands: ed.suggestions.slash_commands ?? true,
    },
    toolbar: {
      showToolbar: ed.toolbar.show_toolbar ?? true,
      floatingToolbar: config.appearance.markdown_toolbar?.floating_formatting_toolbar ?? true,
      showProperties: ed.toolbar.show_properties ?? true,
      showWordCount: ed.toolbar.show_word_count ?? true,
      groups: {
        format: ed.toolbar.groups.format ?? true,
        headings: ed.toolbar.groups.headings ?? true,
        blocks: ed.toolbar.groups.blocks ?? true,
        insert: ed.toolbar.groups.insert ?? true,
      },
    },
  };
}

export function mapSolverToLayoutMode(
  _primaryMode: VaultManifestV4['mode']['primary_mode'],
  solver: VaultManifestV4['canvas_defaults']['solver'],
): LayoutMode {
  switch (solver) {
    case 'timeline':
      return 'timeline';
    case 'fishbone':
      return 'fishbone';
    case 'skill-tree':
      return 'org-chart';
    case 'argument-map':
    case 'mindmap':
    default:
      return 'mindmap';
  }
}

function mapConnectorStyle(
  connector: VaultManifestV4['canvas_defaults']['connector_style'],
): { branchLineStyle: BranchLineStyle; curvature: number } {
  switch (connector) {
    case 'orthogonal':
      return { branchLineStyle: 'orthogonal', curvature: 0 };
    case 'straight':
      return { branchLineStyle: 'rounded-elbow', curvature: 0 };
    case 'bezier':
    default:
      return { branchLineStyle: 'cubic-bezier', curvature: 0.2 };
  }
}

export function deriveGraphBridgePayload(config: EffectiveRuntimeConfig): GraphBridgePayload {
  const gm = config.visual_engine.graph_mode;
  const ds = config.visual_engine.deterministic_solvers;
  const { branchLineStyle, curvature } = mapConnectorStyle(ds.connector_style);
  return {
    modeSignature: `${config.meta.vault_id}:${config.mode.primary_mode}:${ds.default_solver}`,
    layoutMode: mapSolverToLayoutMode(config.mode.primary_mode, ds.default_solver),
    branchLineStyle,
    curvature,
    hideOrphanNodes: gm.hide_orphan_nodes,
    forces: {
      chargeStrength: -Math.abs(gm.repulsion_force),
      linkDistance: gm.link_distance,
      velocityDecay: gm.velocity_decay ?? 0.3,
      alphaDecay: gm.alpha_decay ?? 0.02,
    },
  };
}

export function deriveSchemaBridgePayload(config: EffectiveRuntimeConfig): SchemaBridgePayload {
  return {
    strictMode: config.schema.strict_validation,
    requiredYaml: [...config.schema.required_yaml],
    defaultTemplate: config.schema.default_template,
  };
}

export class UnifiedConfigEngine {
  private activeVaultId = DEFAULT_VAULT_ID;
  private activeVaultName = DEFAULT_VAULT_NAME;
  private activeManifest: VaultManifestV4 = buildDefaultVaultManifestV4({
    vaultId: DEFAULT_VAULT_ID,
    name: DEFAULT_VAULT_NAME,
  });
  private activeEffectiveConfig: EffectiveRuntimeConfig = composeEffectiveRuntimeConfig(
    this.activeManifest,
    buildDefaultUserPreferences(),
  );
  private vaultManifests = new Map<string, VaultManifestV4>();
  private runtimeOverlays = new Map<string, RuntimeScopeDOverlay>();
  private dirHandles = new Map<string, FileSystemDirectoryHandle>();
  private userOverrides: Record<string, unknown> = {};
  private orgPolicyLocks: OrgPolicyLockMap = {};
  private leafOverrides: Record<string, Record<string, unknown>> = {};
  private sessionOverrides: Record<string, unknown> = {};
  private projectingDepth = 0;
  private configEpoch = 0;
  private pendingPersistPromise: Promise<void> = Promise.resolve();

  private sidraConfigBridge: SidraConfigBridgeFn | null = null;
  private themeBridge: ThemeBridgeFn | null = null;
  private editorBridge: EditorBridgeFn | null = null;
  private graphBridge: GraphBridgeFn | null = null;
  private schemaBridge: SchemaBridgeFn | null = null;

  get isProjecting(): boolean {
    return this.projectingDepth > 0;
  }

  getActiveVaultId(): string {
    return this.activeVaultId;
  }

  getActiveManifest(): VaultManifestV4 {
    return this.activeManifest;
  }

  getActiveConfig(): EffectiveRuntimeConfig {
    return this.activeEffectiveConfig;
  }

  registerSidraConfigBridge(fn: SidraConfigBridgeFn): void {
    this.sidraConfigBridge = fn;
    this.runWithProjectionGuard(() => {
      fn(this.activeVaultId, this.activeVaultName, this.activeManifest, this.activeEffectiveConfig);
    });
  }

  registerThemeBridge(fn: ThemeBridgeFn): void {
    this.themeBridge = fn;
    this.runWithProjectionGuard(() => {
      fn(deriveThemeBridgePayload(this.activeEffectiveConfig));
    });
  }

  registerEditorBridge(fn: EditorBridgeFn): void {
    this.editorBridge = fn;
    this.runWithProjectionGuard(() => {
      fn(deriveEditorBridgePayload(this.activeEffectiveConfig));
    });
  }

  registerGraphBridge(fn: GraphBridgeFn): void {
    this.graphBridge = fn;
    this.runWithProjectionGuard(() => {
      fn(deriveGraphBridgePayload(this.activeEffectiveConfig));
    });
  }

  registerSchemaBridge(fn: SchemaBridgeFn): void {
    this.schemaBridge = fn;
    this.runWithProjectionGuard(() => {
      fn(deriveSchemaBridgePayload(this.activeEffectiveConfig));
    });
  }

  reprojectGraphBridge(): void {
    this.runWithProjectionGuard(() => {
      this.graphBridge?.(deriveGraphBridgePayload(this.activeEffectiveConfig));
    });
  }

  onUserPreferencesChanged(): void {
    if (this.isProjecting) return;
    const { manifest, effective } = this.resolveEffectiveState(this.activeManifest, {
      isActorAdmin: false,
    });
    this.activeManifest = manifest;
    this.activeEffectiveConfig = effective;
    this.projectToStores(manifest, effective);
  }

  setActiveDirectoryHandle(vaultId: string, handle: FileSystemDirectoryHandle | null | undefined): void {
    if (!vaultId) return;
    if (handle) this.dirHandles.set(vaultId, handle);
    else this.dirHandles.delete(vaultId);
  }

  private runWithProjectionGuard(fn: () => void): void {
    this.projectingDepth += 1;
    try {
      fn();
    } finally {
      this.projectingDepth -= 1;
    }
  }

  private projectToStores(manifest: VaultManifestV4, effective: EffectiveRuntimeConfig): void {
    this.runWithProjectionGuard(() => {
      this.sidraConfigBridge?.(this.activeVaultId, this.activeVaultName, manifest, effective);
      this.themeBridge?.(deriveThemeBridgePayload(effective));
      this.editorBridge?.(deriveEditorBridgePayload(effective));
      this.graphBridge?.(deriveGraphBridgePayload(effective));
      this.schemaBridge?.(deriveSchemaBridgePayload(effective));
    });
  }

  private writeBootCache(vaultId: string, vaultName: string, manifest: VaultManifestV4): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        SIDRA_STORAGE_KEYS.LS_UNIFIED_CONFIG_CACHE,
        JSON.stringify({ vaultId, vaultName, manifest }),
      );
    } catch {
      /* ignore private-mode storage errors */
    }
  }

  private readBootCache(): { vaultId: string; vaultName: string; manifest: VaultManifestV4 } | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(SIDRA_STORAGE_KEYS.LS_UNIFIED_CONFIG_CACHE);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        vaultId?: string;
        vaultName?: string;
        manifest?: unknown;
        config?: unknown;
      } | null;
      const rawManifest = parsed?.manifest ?? parsed?.config;
      if (!rawManifest) return null;
      const migrated = migrateConfigV3ToV4(rawManifest);
      if (!migrated) return null;
      if (migrated.migratedFromV3 && migrated.extractedUserPreferences) {
        useUserPreferencesStore
          .getState()
          .seedFromLegacyV3IfUncustomized(migrated.extractedUserPreferences);
      }
      return {
        vaultId: parsed?.vaultId || DEFAULT_VAULT_ID,
        vaultName: parsed?.vaultName || DEFAULT_VAULT_NAME,
        manifest: migrated.manifest,
      };
    } catch {
      return null;
    }
  }

  /** Synchronous startup hydration for Scope A prefs & Scope B cached manifest (zero FOUC). */
  hydrateBootSync(): EffectiveRuntimeConfig {
    purgeDeadSplitBrainKeys();
    this.runWithProjectionGuard(() => {
      useUserPreferencesStore.getState().hydrateSync();
    });

    const cached = this.readBootCache();
    if (cached) {
      this.activeVaultId = cached.vaultId;
      this.activeVaultName = cached.vaultName;
      this.vaultManifests.set(cached.vaultId, cached.manifest);
      const { manifest, effective } = this.resolveEffectiveState(cached.manifest, {
        isActorAdmin: false,
      });
      this.activeManifest = manifest;
      this.activeEffectiveConfig = effective;
      this.projectToStores(manifest, effective);
      return effective;
    }

    const fallback = this.resolveEffectiveState(this.activeManifest, { isActorAdmin: false });
    this.activeManifest = fallback.manifest;
    this.activeEffectiveConfig = fallback.effective;
    this.projectToStores(fallback.manifest, fallback.effective);
    return fallback.effective;
  }

  getCachedVaultManifest(vaultId: string, vaultName = DEFAULT_VAULT_NAME): VaultManifestV4 {
    const id = vaultId || DEFAULT_VAULT_ID;
    const inMem = this.vaultManifests.get(id);
    if (inMem) return inMem;
    const cached = this.readBootCache();
    if (cached && cached.vaultId === id) {
      this.vaultManifests.set(id, cached.manifest);
      return cached.manifest;
    }
    return buildDefaultVaultManifestV4({ vaultId: id, name: vaultName });
  }

  getCachedVaultConfig(vaultId: string, vaultName = DEFAULT_VAULT_NAME): VaultManifestV4 {
    return this.getCachedVaultManifest(vaultId, vaultName);
  }

  /** Asynchronously loads `.sidra/config.json` (migrating v3 -> v4 if needed) and hydrates `plugin_kv`. */
  async hydrateVault(
    vaultId: string,
    vaultName: string,
    dirHandle?: FileSystemDirectoryHandle | null,
    embeddedConfig?: unknown,
  ): Promise<VaultManifestV4> {
    const id = vaultId || DEFAULT_VAULT_ID;
    const name = vaultName || DEFAULT_VAULT_NAME;
    const startEpoch = this.configEpoch;
    const prevVaultId = this.activeVaultId;

    await this.pendingPersistPromise;
    await sidraAssetsDB.hydratePluginKvForVault(id);
    if (this.configEpoch !== startEpoch && prevVaultId === id && this.activeVaultId === id) {
      return this.activeManifest;
    }

    this.activeVaultId = id;
    this.activeVaultName = name;
    if (dirHandle) {
      this.dirHandles.set(id, dirHandle);
    }

    const rawText = await sidraBundleService.loadTextAsset(id, SIDRA_CONFIG_REL_PATH, dirHandle);
    if (this.configEpoch !== startEpoch && prevVaultId === id && this.activeVaultId === id) {
      return this.activeManifest;
    }

    let migrationResult = null as ReturnType<typeof migrateConfigV3ToV4>;
    if (rawText) {
      try {
        migrationResult = migrateConfigV3ToV4(JSON.parse(rawText));
      } catch {
        migrationResult = null;
      }
    }

    if (!migrationResult && embeddedConfig) {
      migrationResult = migrateConfigV3ToV4(embeddedConfig);
    }

    let baseManifest: VaultManifestV4;
    if (migrationResult) {
      baseManifest = migrationResult.manifest;
      if (migrationResult.migratedFromV3) {
        if (migrationResult.extractedUserPreferences) {
          this.runWithProjectionGuard(() => {
            useUserPreferencesStore
              .getState()
              .seedFromLegacyV3IfUncustomized(migrationResult!.extractedUserPreferences!);
          });
        }
        if (migrationResult.extractedPluginKv) {
          for (const [pluginId, kvData] of Object.entries(migrationResult.extractedPluginKv)) {
            await sidraAssetsDB.writePluginKv(id, pluginId, kvData);
          }
        }
        if (migrationResult.extractedPublishing || migrationResult.extractedAccess) {
          const defOverlay = buildDefaultRuntimeOverlay({
            primaryMode: baseManifest.mode.primary_mode,
            license: baseManifest.meta.default_license,
          });
          this.runtimeOverlays.set(id, {
            publishing: migrationResult.extractedPublishing ?? defOverlay.publishing,
            access: migrationResult.extractedAccess ?? defOverlay.access,
          });
        }
      }
      if (migrationResult.migratedFromV3 || !rawText) {
        await sidraBundleService.saveTextAsset(
          id,
          SIDRA_CONFIG_REL_PATH,
          JSON.stringify(baseManifest, null, 2),
          dirHandle,
        );
      }
    } else {
      baseManifest =
        this.vaultManifests.get(id) ?? buildDefaultVaultManifestV4({ vaultId: id, name });
      await sidraBundleService.saveTextAsset(
        id,
        SIDRA_CONFIG_REL_PATH,
        JSON.stringify(baseManifest, null, 2),
        dirHandle,
      );
    }

    if (this.configEpoch !== startEpoch && prevVaultId === id && this.activeVaultId === id) {
      return this.activeManifest;
    }

    const resolved = this.resolveEffectiveState(baseManifest, { isActorAdmin: false });
    this.vaultManifests.set(id, resolved.manifest);
    this.activeManifest = resolved.manifest;
    this.activeEffectiveConfig = resolved.effective;
    this.writeBootCache(id, name, resolved.manifest);
    this.projectToStores(resolved.manifest, resolved.effective);
    return resolved.manifest;
  }

  /** Commits pure VaultManifestV4 (Scope B) synchronously and queues `.sidra/config.json` persistence. */
  commitVaultManifestSync(
    vaultId: string,
    nextManifest: VaultManifestV4,
    dirHandle?: FileSystemDirectoryHandle | null,
    options?: { isActorAdmin?: boolean; activate?: boolean },
  ): boolean {
    const id = vaultId || this.activeVaultId || DEFAULT_VAULT_ID;
    const check = vaultManifestV4Schema.safeParse(nextManifest);
    if (!check.success) return false;

    this.configEpoch += 1;
    if (dirHandle) {
      this.dirHandles.set(id, dirHandle);
    }

    const resolved = this.resolveEffectiveState(check.data, {
      isActorAdmin: options?.isActorAdmin ?? false,
    });
    const finalName = resolved.manifest.meta.name || this.activeVaultName;

    this.vaultManifests.set(id, resolved.manifest);
    if (options?.activate || id === this.activeVaultId || !this.vaultManifests.has(this.activeVaultId)) {
      this.activeVaultId = id;
      this.activeVaultName = finalName;
      this.activeManifest = resolved.manifest;
      this.activeEffectiveConfig = resolved.effective;
      this.writeBootCache(id, finalName, resolved.manifest);
      this.projectToStores(resolved.manifest, resolved.effective);
    }

    const handleToUse = dirHandle ?? this.dirHandles.get(id);
    const serialized = JSON.stringify(resolved.manifest, null, 2);
    this.queuePersist(async () => {
      await sidraBundleService.saveTextAsset(id, SIDRA_CONFIG_REL_PATH, serialized, handleToUse);
    });
    return true;
  }

  /** Commits a v4 manifest or upgrades a legacy v3 config cleanly without overwriting Scope A prefs. */
  commitVaultConfigSync(
    vaultId: string,
    nextConfig: VaultManifestV4 | SidraConfigV3,
    dirHandle?: FileSystemDirectoryHandle | null,
    options?: { isActorAdmin?: boolean; activate?: boolean },
  ): boolean {
    const migrated = migrateConfigV3ToV4(nextConfig);
    if (!migrated) return false;
    if (migrated.migratedFromV3 && migrated.extractedPublishing) {
      this.patchRuntimeScopeDOverlay(vaultId, {
        publishing: migrated.extractedPublishing,
        ...(migrated.extractedAccess ? { access: migrated.extractedAccess } : {}),
      });
    }
    return this.commitVaultManifestSync(vaultId, migrated.manifest, dirHandle, options);
  }

  async commitVaultManifest(
    vaultId: string,
    nextManifest: VaultManifestV4,
    dirHandle?: FileSystemDirectoryHandle | null,
    options?: { isActorAdmin?: boolean },
  ): Promise<boolean> {
    const ok = this.commitVaultManifestSync(vaultId, nextManifest, dirHandle, options);
    if (!ok) return false;
    await this.flush();
    return true;
  }

  async commitVaultConfig(
    vaultId: string,
    nextConfig: VaultManifestV4 | SidraConfigV3,
    dirHandle?: FileSystemDirectoryHandle | null,
    options?: { isActorAdmin?: boolean },
  ): Promise<boolean> {
    const ok = this.commitVaultConfigSync(vaultId, nextConfig, dirHandle, options);
    if (!ok) return false;
    await this.flush();
    return true;
  }

  async syncVaultToDirectoryHandle(
    vaultId: string,
    dirHandle: FileSystemDirectoryHandle | null | undefined,
  ): Promise<boolean> {
    if (!dirHandle) return false;
    this.dirHandles.set(vaultId, dirHandle);
    const manifest = this.getCachedVaultManifest(vaultId);
    const serialized = JSON.stringify(manifest, null, 2);
    const saved = await sidraBundleService.saveTextAsset(
      vaultId,
      SIDRA_CONFIG_REL_PATH,
      serialized,
      dirHandle,
    );
    return Boolean(saved);
  }

  /** Updates in-memory Scope D overlay (`publishing`/`access`) without dirtying `.sidra/config.json`. */
  patchRuntimeScopeDOverlay(
    vaultId: string,
    patch: Partial<RuntimeScopeDOverlay>,
  ): void {
    const id = vaultId || this.activeVaultId;
    const manifest = this.vaultManifests.get(id) ?? this.activeManifest;
    const base =
      this.runtimeOverlays.get(id) ??
      buildDefaultRuntimeOverlay({
        primaryMode: manifest.mode.primary_mode,
        license: manifest.meta.default_license,
      });

    const nextOverlay: RuntimeScopeDOverlay = {
      publishing: patch.publishing ? { ...base.publishing, ...patch.publishing } : base.publishing,
      access: patch.access ? { ...base.access, ...patch.access } : base.access,
    };
    this.runtimeOverlays.set(id, nextOverlay);

    if (id === this.activeVaultId) {
      const resolved = this.resolveEffectiveState(this.activeManifest, { isActorAdmin: false });
      this.activeEffectiveConfig = resolved.effective;
      this.projectToStores(resolved.manifest, resolved.effective);
    }
  }

  /** Scope A appearance patch from `useThemeStore` — never writes `.sidra/config.json`. */
  patchAppearanceFromThemeStore(patch: ThemePatchFromStore): void {
    if (this.isProjecting) return;

    const prefsStore = useUserPreferencesStore.getState();
    if (patch.resetAllAppearance) {
      prefsStore.updateAppearance((app) => {
        const preservedEditor = app.editor;
        const preservedAssistant = app.writing_assistant;
        const preservedToolbar = app.markdown_toolbar;
        const preservedSync = app.system_sync;
        Object.assign(app, structuredClone(DEFAULT_APPEARANCE_CONFIG_V4));
        app.editor = preservedEditor;
        app.writing_assistant = preservedAssistant;
        app.markdown_toolbar = preservedToolbar;
        app.system_sync = preservedSync;
      });
    } else {
      prefsStore.updateAppearance((app) => {
        if (patch.clearCoreColorOverrides) {
          for (const k of Object.keys(app.token_overrides)) {
            if (k.startsWith('core.')) {
              delete app.token_overrides[k];
            }
          }
        }
        if (patch.colorsPatch) {
          for (const [k, val] of Object.entries(patch.colorsPatch)) {
            if (typeof val === 'string') {
              app.token_overrides[`core.${k}`] = val;
            }
          }
        }
        if (patch.presetId !== undefined) {
          const canonical = canonicalizeThemeId(patch.presetId);
          const preset = resolveThemePreset(canonical, app.custom_themes);
          app.theme = canonical;
          app.mode = preset.mode;
          app.accessibility.high_contrast = canonical === 'high-contrast-aaa';
        }
        if (patch.mode !== undefined) {
          app.mode = patch.mode;
        }
        if (patch.typographyPatch) {
          const t = patch.typographyPatch;
          if (t.uiFont !== undefined) app.fonts.slots.ui = t.uiFont;
          if (t.proseFont !== undefined) {
            app.fonts.slots.prose = t.proseFont;
            app.editor.font_family = mapProseFontToEditorFamily(t.proseFont);
          }
          if (t.headingFont !== undefined) app.fonts.slots.heading = t.headingFont;
          if (t.displayFont !== undefined && t.headingFont === undefined) {
            app.fonts.slots.heading = t.displayFont;
          }
          if (t.monoFont !== undefined) app.fonts.slots.mono = t.monoFont;
          if (t.graphFont !== undefined) app.fonts.slots.graph = t.graphFont;
          if (t.uiScale !== undefined) app.fonts.ui_scale = Math.min(1.5, Math.max(0.75, t.uiScale));
          if (t.proseSize !== undefined) {
            const clamped = Math.min(32, Math.max(10, t.proseSize));
            app.fonts.prose_size_px = clamped;
            app.editor.font_size_px = clamped;
          }
          if (t.lineHeight !== undefined) {
            const clamped = Math.min(2.4, Math.max(1.1, t.lineHeight));
            app.fonts.line_height = clamped;
            app.editor.line_height = clamped;
          }
          if (t.letterSpacing !== undefined) {
            app.fonts.letter_spacing_em = Math.min(0.25, Math.max(-0.1, t.letterSpacing));
          }
          if (t.readableWidth !== undefined) {
            const clamped = Math.min(140, Math.max(40, Math.round(t.readableWidth)));
            app.fonts.readable_width_ch = clamped;
            app.editor.max_line_width_ch = clamped;
          }
        }
        if (patch.layoutPatch) {
          const l = patch.layoutPatch;
          if (l.density !== undefined) app.layout.density = l.density;
          if (l.radiusPreset !== undefined) app.layout.radius_preset = l.radiusPreset;
          if (l.showStatusBar !== undefined) {
            if (!l.showStatusBar) {
              app.chrome.desktop.status_bar_position = 'hidden';
            } else if (app.chrome.desktop.status_bar_position === 'hidden') {
              app.chrome.desktop.status_bar_position = 'bottom';
            }
          }
          if (l.ribbonPosition !== undefined) {
            app.chrome.desktop.ribbon_position = l.ribbonPosition;
          }
        }
        if (patch.motionPatch) {
          const m = patch.motionPatch;
          if (m.reducedMotion !== undefined) app.accessibility.reduced_motion = m.reducedMotion;
          if (m.glassEffects !== undefined) app.accessibility.glass_effects = m.glassEffects;
          if (m.colorblindPreview !== undefined) {
            app.accessibility.colorblind_preview = m.colorblindPreview;
          }
          if (m.loaderStyle !== undefined) {
            app.accessibility.loader_style = m.loaderStyle;
          }
        }
        if (patch.customCssSnippet !== undefined) {
          app.snippets.inline_css = patch.customCssSnippet;
        }
      });
    }

    if (patch.physicsPatch) {
      const nextManifest = structuredClone(this.activeManifest);
      const c = nextManifest.canvas_defaults;
      if (typeof patch.physicsPatch.chargeStrength === 'number') {
        c.repulsion_force = Math.abs(patch.physicsPatch.chargeStrength);
      }
      if (typeof patch.physicsPatch.linkDistance === 'number') {
        c.link_distance = Math.max(1, patch.physicsPatch.linkDistance);
      }
      if (typeof patch.physicsPatch.velocityDecay === 'number') {
        c.velocity_decay = Math.min(1, Math.max(0.01, patch.physicsPatch.velocityDecay));
      }
      if (typeof patch.physicsPatch.alphaDecay === 'number') {
        c.alpha_decay = Math.min(0.5, Math.max(0.001, patch.physicsPatch.alphaDecay));
      }
      this.commitVaultManifestSync(this.activeVaultId, nextManifest);
    }
  }

  /** Scope A editor patch from `useEditorSettingsStore` — never writes `.sidra/config.json`. */
  patchEditorFromEditorStore(patch: EditorPatchFromStore): void {
    if (this.isProjecting) return;

    useUserPreferencesStore.getState().updateAppearance((app) => {
      if (patch.resetAllEditor) {
        app.editor = structuredClone(DEFAULT_APPEARANCE_CONFIG_V4.editor);
        app.markdown_toolbar = structuredClone(DEFAULT_APPEARANCE_CONFIG_V4.markdown_toolbar);
        return;
      }
      const ed = app.editor;
      if (patch.appearancePatch) {
        const a = patch.appearancePatch;
        if (a.fontFamily !== undefined) {
          ed.font_family = a.fontFamily;
          app.fonts.slots.prose = mapEditorFamilyToProseFont(a.fontFamily, app.fonts.slots.prose);
        }
        if (a.fontSize !== undefined) {
          const clamped = Math.min(32, Math.max(10, a.fontSize));
          ed.font_size_px = clamped;
          app.fonts.prose_size_px = clamped;
        }
        if (a.lineHeight !== undefined) {
          const clamped = Math.min(2.4, Math.max(1.1, a.lineHeight));
          ed.line_height = clamped;
          app.fonts.line_height = clamped;
        }
        if (a.contentWidth !== undefined) {
          const clamped = Math.min(140, Math.max(40, Math.round(a.contentWidth)));
          ed.max_line_width_ch = clamped;
          app.fonts.readable_width_ch = clamped;
        }
        if (a.limitContentWidth !== undefined) {
          ed.limit_content_width = a.limitContentWidth;
          if (a.layoutWidth === undefined) {
            ed.layout_width = a.limitContentWidth ? 'readable' : 'wide';
          }
        }
        if (a.layoutWidth !== undefined) {
          ed.layout_width = a.layoutWidth;
          if (a.limitContentWidth === undefined) {
            ed.limit_content_width = a.layoutWidth === 'readable';
          }
        }
        if (a.showReadingProgress !== undefined) ed.show_reading_progress = a.showReadingProgress;
        if (a.showReadingMeta !== undefined) ed.show_reading_meta = a.showReadingMeta;
        if (a.showLineNumbers !== undefined) ed.show_line_numbers = a.showLineNumbers;
        if (a.highlightActiveLine !== undefined) ed.highlight_active_line = a.highlightActiveLine;
        if (a.highlightSelectionMatches !== undefined) ed.highlight_selection_matches = a.highlightSelectionMatches;
      }
      if (patch.behaviorPatch) {
        const b = patch.behaviorPatch;
        if (b.defaultViewMode !== undefined) ed.default_view_mode = b.defaultViewMode;
        if (b.doubleClickToEdit !== undefined) ed.double_click_to_edit = b.doubleClickToEdit;
        if (b.lineWrapping !== undefined) ed.line_wrapping = b.lineWrapping;
        if (b.indentUnit !== undefined) ed.indent_unit = Math.min(8, Math.max(1, Math.round(b.indentUnit)));
        if (b.tabIndents !== undefined) ed.tab_indents = b.tabIndents;
        if (b.autoCloseBrackets !== undefined) ed.auto_pair_brackets = b.autoCloseBrackets;
        if (b.bracketMatching !== undefined) ed.bracket_matching = b.bracketMatching;
        if (b.indentOnInput !== undefined) ed.indent_on_input = b.indentOnInput;
        if (b.spellcheck !== undefined) ed.spellcheck = b.spellcheck;
        if (b.autoSaveDelay !== undefined) ed.auto_save_delay_ms = Math.min(10000, Math.max(100, Math.round(b.autoSaveDelay)));
      }
      if (patch.suggestionsPatch) {
        ed.suggestions = { ...ed.suggestions, ...patch.suggestionsPatch };
      }
      if (patch.toolbarPatch) {
        const t = patch.toolbarPatch;
        if (t.showToolbar !== undefined) ed.toolbar.show_toolbar = t.showToolbar;
        if (t.floatingToolbar !== undefined) {
          app.markdown_toolbar.floating_formatting_toolbar = t.floatingToolbar;
        }
        if (t.showProperties !== undefined) ed.toolbar.show_properties = t.showProperties;
        if (t.showWordCount !== undefined) ed.toolbar.show_word_count = t.showWordCount;
      }
      if (patch.toolbarGroupPatch) {
        ed.toolbar.groups[patch.toolbarGroupPatch.group] = patch.toolbarGroupPatch.enabled;
      }
    });
  }

  /** Scope B schema patch from `useSchemaStore` -> persists into Vault Manifest v4. */
  patchSchemaFromSchemaStore(patch: {
    strictMode?: boolean;
    requiredYaml?: string[];
    defaultTemplate?: string;
  }): void {
    if (this.isProjecting) return;

    const current = structuredClone(this.activeManifest);
    let changed = false;

    if (
      patch.strictMode !== undefined &&
      current.schema.strict_validation !== patch.strictMode
    ) {
      current.schema.strict_validation = patch.strictMode;
      changed = true;
    }

    if (patch.requiredYaml !== undefined) {
      const normalized = Array.from(
        new Set(patch.requiredYaml.map((k) => k.trim()).filter(Boolean)),
      );
      if (JSON.stringify(current.schema.required_yaml) !== JSON.stringify(normalized)) {
        current.schema.required_yaml = normalized;
        changed = true;
      }
    }

    if (
      patch.defaultTemplate !== undefined &&
      patch.defaultTemplate.trim() &&
      current.schema.default_template !== patch.defaultTemplate.trim()
    ) {
      current.schema.default_template = patch.defaultTemplate.trim();
      changed = true;
    }

    if (!changed) return;
    this.commitVaultManifestSync(this.activeVaultId, current);
  }

  /* ----------------------- 6-Layer Cascading Governance ------------------- */

  setOrgPolicyLock(dotPath: string, value: unknown, locked: boolean): void {
    this.orgPolicyLocks[dotPath] = { value, locked };
    const resolved = this.resolveEffectiveState(this.activeManifest, { isActorAdmin: false });
    this.activeManifest = resolved.manifest;
    this.activeEffectiveConfig = resolved.effective;
    this.projectToStores(resolved.manifest, resolved.effective);
  }

  clearOrgPolicyLock(dotPath: string): void {
    delete this.orgPolicyLocks[dotPath];
    const base = this.vaultManifests.get(this.activeVaultId) ?? this.activeManifest;
    const resolved = this.resolveEffectiveState(base, { isActorAdmin: false });
    this.activeManifest = resolved.manifest;
    this.activeEffectiveConfig = resolved.effective;
    this.projectToStores(resolved.manifest, resolved.effective);
  }

  setUserOverride(dotPath: string, value: unknown): void {
    this.userOverrides[dotPath] = value;
  }

  setLeafOverride(dotPath: string, leafId: string, value: unknown): void {
    if (!this.leafOverrides[leafId]) this.leafOverrides[leafId] = {};
    this.leafOverrides[leafId][dotPath] = value;
  }

  clearLeafOverrides(leafId?: string): void {
    if (leafId) delete this.leafOverrides[leafId];
    else this.leafOverrides = {};
  }

  setSessionOverride(dotPath: string, value: unknown): void {
    this.sessionOverrides[dotPath] = value;
  }

  clearSessionOverrides(): void {
    this.sessionOverrides = {};
  }

  resolvePath<T = unknown>(
    dotPath: string,
    options?: { leafId?: string; isActorAdmin?: boolean; systemDefault?: T },
  ): ResolvedConfigEntry<T> {
    const sysManifest = buildDefaultVaultManifestV4({
      vaultId: this.activeVaultId,
      name: this.activeVaultName,
    });
    const sysEffective = composeEffectiveRuntimeConfig(sysManifest, buildDefaultUserPreferences());
    const vaultSource = this.vaultManifests.get(this.activeVaultId) ?? this.activeManifest;
    const userPrefs = useUserPreferencesStore.getState().preferences;

    const manifestPath = mapDotPathForManifest(dotPath);
    const sysVal = (options?.systemDefault ?? getNestedValue(sysEffective, dotPath)) as T;
    const vaultVal = manifestPath
      ? (getNestedValue(vaultSource, manifestPath) as T | undefined)
      : undefined;
    const scopeAUserVal =
      getNestedValue(userPrefs, dotPath) ?? getNestedValue(this.userOverrides, dotPath);
    const userVal = (this.userOverrides[dotPath] ??
      (manifestPath ? undefined : scopeAUserVal)) as T | undefined;
    const leafVal = options?.leafId
      ? (this.leafOverrides[options.leafId]?.[dotPath] as T | undefined)
      : undefined;
    const sessionVal = this.sessionOverrides[dotPath] as T | undefined;
    const lock = this.orgPolicyLocks[dotPath] as OrgPolicyLockEntry<T> | undefined;

    return resolveCascadingConfig<T>(
      {
        system: sysVal,
        vault: vaultVal,
        user: userVal,
        leaf: leafVal,
        session: sessionVal,
      },
      lock,
      options?.isActorAdmin ?? false,
    );
  }

  private resolveEffectiveState(
    baseManifest: VaultManifestV4,
    options?: { leafId?: string; isActorAdmin?: boolean },
  ): { manifest: VaultManifestV4; effective: EffectiveRuntimeConfig } {
    const userPrefs = useUserPreferencesStore.getState().preferences;
    const overlay = this.runtimeOverlays.get(baseManifest.meta.vault_id);

    const paths = new Set<string>([
      ...Object.keys(this.orgPolicyLocks),
      ...Object.keys(this.userOverrides),
      ...Object.keys(this.sessionOverrides),
      ...(options?.leafId ? Object.keys(this.leafOverrides[options.leafId] ?? {}) : []),
    ]);

    if (paths.size === 0) {
      return {
        manifest: baseManifest,
        effective: composeEffectiveRuntimeConfig(baseManifest, userPrefs, overlay),
      };
    }

    const manifestClone = structuredClone(baseManifest) as unknown as Record<string, unknown>;
    const prefsClone = structuredClone(userPrefs) as unknown as Record<string, unknown>;
    const sysManifest = buildDefaultVaultManifestV4({
      vaultId: baseManifest.meta.vault_id,
      name: baseManifest.meta.name,
    });
    const sysPrefs = buildDefaultUserPreferences();
    const sysEffective = composeEffectiveRuntimeConfig(sysManifest, sysPrefs);

    for (const dotPath of paths) {
      const lock = this.orgPolicyLocks[dotPath];
      const manifestPath = mapDotPathForManifest(dotPath);
      const sysVal = getNestedValue(sysEffective, dotPath);
      const vaultVal = manifestPath ? getNestedValue(baseManifest, manifestPath) : undefined;
      const scopeAVal = manifestPath ? undefined : getNestedValue(userPrefs, dotPath);
      const userVal = this.userOverrides[dotPath] ?? scopeAVal;
      const leafVal = options?.leafId ? this.leafOverrides[options.leafId]?.[dotPath] : undefined;
      const sessionVal = this.sessionOverrides[dotPath];

      const resolved = resolveCascadingConfig(
        {
          system: sysVal,
          vault: vaultVal,
          user: userVal,
          leaf: leafVal,
          session: sessionVal,
        },
        lock,
        options?.isActorAdmin ?? false,
      );

      if (resolved.value === undefined) continue;

      if (manifestPath) {
        setNestedValue(manifestClone, manifestPath, resolved.value);
      } else if (dotPath === 'appearance.theme' && typeof resolved.value === 'string') {
        setNestedValue(prefsClone, 'appearance.theme', canonicalizeThemeId(resolved.value));
      } else if (dotPath.startsWith('appearance.') || dotPath === 'locale' || dotPath === 'settingsTier' || dotPath === 'safe_mode' || dotPath.startsWith('hotkeys.')) {
        setNestedValue(prefsClone, dotPath, resolved.value);
      }
    }

    const validManifestRes = vaultManifestV4Schema.safeParse(manifestClone);
    const nextManifest = validManifestRes.success ? validManifestRes.data : baseManifest;
    const nextEffective = composeEffectiveRuntimeConfig(
      nextManifest,
      prefsClone as unknown as UserPreferences,
      overlay,
    );
    return { manifest: nextManifest, effective: nextEffective };
  }

  private queuePersist(task: () => Promise<void>): void {
    this.pendingPersistPromise = this.pendingPersistPromise
      .then(task)
      .catch((err) => {
        console.warn('[UnifiedConfigEngine] Persistence failed:', err);
      });
  }

  async flush(): Promise<void> {
    await Promise.all([
      this.pendingPersistPromise,
      useUserPreferencesStore.getState().flush(),
      sidraAssetsDB.flushPluginKv(),
    ]);
  }

  resetForTesting(): void {
    this.activeVaultId = DEFAULT_VAULT_ID;
    this.activeVaultName = DEFAULT_VAULT_NAME;
    this.vaultManifests.clear();
    this.runtimeOverlays.clear();
    this.dirHandles.clear();
    this.userOverrides = {};
    this.orgPolicyLocks = {};
    this.leafOverrides = {};
    this.sessionOverrides = {};
    purgeDeadSplitBrainKeys();
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SIDRA_STORAGE_KEYS.LS_UNIFIED_CONFIG_CACHE);
    }
    this.runWithProjectionGuard(() => {
      useUserPreferencesStore.getState().resetPreferences();
    });
    this.activeManifest = buildDefaultVaultManifestV4({
      vaultId: DEFAULT_VAULT_ID,
      name: DEFAULT_VAULT_NAME,
    });
    this.activeEffectiveConfig = composeEffectiveRuntimeConfig(
      this.activeManifest,
      useUserPreferencesStore.getState().preferences,
    );
    this.projectToStores(this.activeManifest, this.activeEffectiveConfig);
  }
}

export const unifiedConfigEngine = new UnifiedConfigEngine();

registerDomainPort('configSync', {
  syncVaultToDirectoryHandle: async (vaultId, dirHandle) => {
    await unifiedConfigEngine.syncVaultToDirectoryHandle(vaultId, dirHandle);
  },
  normalizeToVaultManifestV4: (raw, fallback) =>
    normalizeToVaultManifestV4(raw, fallback),
});

subscribeUserPreferences(() => {
  unifiedConfigEngine.onUserPreferencesChanged();
});

export { normalizeConditioningMode };
