import {
  type EffectiveRuntimeConfig,
  type PresetImpactDiffItem,
  type VaultManifestV4,
  type WorkspacePresetEntry,
} from './sidraConfigV4.schema';

export const BUILT_IN_PRESETS: readonly WorkspacePresetEntry[] = [
  {
    id: 'core-freeform',
    name: 'Freeform',
    group: 'built_in',
    primaryMode: 'freeform',
    origin: 'core_preset',
    authorHandle: '@sidra.core',
    description: 'Eksplorasi asosiatif dengan simulasi fisika D3 Free-Force tanpa skema kaku.',
    badge: 'Core Built-in',
    configPatch: {
      primaryMode: 'freeform',
      presetOrigin: 'core_preset',
      defaultView: 'graph',
      reorganizeBy: 'tags',
      restructureMode: 'virtual_grouping',
      defaultSolver: 'mindmap',
      connectorStyle: 'bezier',
      hideOrphanNodes: false,
      defaultLens: 'atlas',
      academyEnabled: false,
      zenFocusMode: false,
      defaultTemplate: 'atomic-note',
      requiredYaml: ['tags'],
      strictValidation: false,
    },
  },
  {
    id: 'core-atlas',
    name: 'Atlas',
    group: 'built_in',
    primaryMode: 'atlas',
    origin: 'core_preset',
    authorHandle: '@sidra.core',
    description: 'Peta konsep & argument map deterministik dengan indeks backlinks lintas-vault.',
    badge: 'Core Built-in',
    configPatch: {
      primaryMode: 'atlas',
      presetOrigin: 'core_preset',
      defaultView: 'diagram',
      reorganizeBy: 'backlinks',
      restructureMode: 'virtual_grouping',
      defaultSolver: 'argument-map',
      connectorStyle: 'bezier',
      hideOrphanNodes: true,
      defaultLens: 'atlas',
      academyEnabled: false,
      zenFocusMode: false,
      defaultTemplate: 'argument-claim',
      requiredYaml: ['epistemic_status', 'claim_type', 'tags'],
      strictValidation: true,
    },
  },
  {
    id: 'core-studio',
    name: 'Studio',
    group: 'built_in',
    primaryMode: 'studio',
    origin: 'core_preset',
    authorHandle: '@sidra.core',
    description: 'Fokus penulisan esai & monograf panjang dengan Deep Explorer Table untuk audit sitasi.',
    badge: 'Core Built-in',
    configPatch: {
      primaryMode: 'studio',
      presetOrigin: 'core_preset',
      defaultView: 'table',
      reorganizeBy: 'properties',
      restructureMode: 'virtual_grouping',
      defaultSolver: 'timeline',
      connectorStyle: 'orthogonal',
      hideOrphanNodes: true,
      defaultLens: 'publication',
      academyEnabled: false,
      zenFocusMode: false,
      defaultTemplate: 'longform-essay',
      requiredYaml: ['status', 'epistemic_status', 'author', 'license'],
      strictValidation: true,
    },
  },
  {
    id: 'core-academy',
    name: 'Academy',
    group: 'built_in',
    primaryMode: 'academy',
    origin: 'core_preset',
    authorHandle: '@sidra.core',
    description: 'Living Skill Tree DAG 5-level dengan prasyarat tervalidasi dan Zen Focus Mode.',
    badge: 'Core Built-in',
    configPatch: {
      primaryMode: 'academy',
      presetOrigin: 'core_preset',
      defaultView: 'diagram',
      reorganizeBy: 'hierarchy',
      restructureMode: 'virtual_grouping',
      defaultSolver: 'skill-tree',
      connectorStyle: 'orthogonal',
      hideOrphanNodes: true,
      defaultLens: 'course',
      academyEnabled: true,
      zenFocusMode: true,
      defaultTemplate: 'modul-silabus',
      requiredYaml: ['academy_level', 'lms_status', 'prerequisites', 'epistemic_status'],
      strictValidation: true,
    },
  },
  {
    id: 'core-scholar-preview',
    name: 'Scholar',
    group: 'built_in',
    primaryMode: 'scholar',
    origin: 'core_preset',
    authorHandle: '@sidra.core',
    description: 'Mode tinjauan sejawat & verifikasi bibliografi ORCID/DOI (Roadmap v2.2 Preview).',
    badge: 'Roadmap v2.2 Preview',
    previewOnly: true,
    configPatch: {
      primaryMode: 'atlas',
      presetOrigin: 'core_preset',
      defaultView: 'table',
      reorganizeBy: 'properties',
      restructureMode: 'virtual_grouping',
      defaultSolver: 'argument-map',
      connectorStyle: 'straight',
      hideOrphanNodes: true,
      defaultLens: 'publication',
      academyEnabled: false,
      zenFocusMode: false,
      defaultTemplate: 'peer-review-dossier',
      requiredYaml: ['epistemic_status', 'doi', 'citation_key', 'license'],
      strictValidation: true,
    },
  },
];

export const INITIAL_USER_CUSTOM_PRESETS: WorkspacePresetEntry[] = [];

export const COMMUNITY_PRESETS: readonly WorkspacePresetEntry[] = [];

function toManifestView(input: VaultManifestV4 | EffectiveRuntimeConfig): VaultManifestV4 {
  return {
    meta: input.meta,
    mode: {
      primary_mode: input.mode.primary_mode,
      starter_id: input.mode.starter_id,
      preset_origin: input.mode.preset_origin,
    },
    canvas_defaults: input.canvas_defaults,
    views_defaults: input.views_defaults,
    schema: {
      templates_dir: input.schema.templates_dir,
      default_template: input.schema.default_template,
      required_yaml: input.schema.required_yaml,
      epistemic_stages: input.schema.epistemic_stages,
      strict_validation: input.schema.strict_validation,
    },
    study_rules: input.study_rules,
    recommended_extensions: input.recommended_extensions,
  };
}

export function computePresetImpactDiff(
  currentConfig: VaultManifestV4 | EffectiveRuntimeConfig,
  preset: WorkspacePresetEntry,
): PresetImpactDiffItem[] {
  const m = toManifestView(currentConfig);
  const p = preset.configPatch;
  const candidates: PresetImpactDiffItem[] = [
    {
      path: 'mode.primary_mode',
      label: 'Primary Workspace Mode',
      before: m.mode.primary_mode,
      after: p.primaryMode,
      severity: 'layout',
    },
    {
      path: 'mode.preset_origin',
      label: 'Preset Origin',
      before: m.mode.preset_origin,
      after: p.presetOrigin,
      severity: 'info',
    },
    {
      path: 'views_defaults.default_explorer_view',
      label: 'Explorer View Default',
      before: m.views_defaults.default_explorer_view,
      after: p.defaultView,
      severity: 'layout',
    },
    {
      path: 'views_defaults.default_group_by',
      label: 'Group / Reorganize By',
      before: m.views_defaults.default_group_by,
      after: p.reorganizeBy,
      severity: 'layout',
    },
    {
      path: 'views_defaults.restructure_mode',
      label: 'Restructure Mode',
      before: m.views_defaults.restructure_mode,
      after: p.restructureMode,
      severity: 'schema',
    },
    {
      path: 'canvas_defaults.solver',
      label: 'Deterministic Solver',
      before: m.canvas_defaults.solver,
      after: p.defaultSolver,
      severity: 'layout',
    },
    {
      path: 'canvas_defaults.connector_style',
      label: 'Connector Line Style',
      before: m.canvas_defaults.connector_style,
      after: p.connectorStyle,
      severity: 'layout',
    },
    {
      path: 'canvas_defaults.hide_orphans',
      label: 'Hide Orphan Nodes',
      before: String(m.canvas_defaults.hide_orphans),
      after: String(p.hideOrphanNodes),
      severity: 'info',
    },
    {
      path: 'study_rules.enabled',
      label: 'Study Conditioning Rules',
      before: String(m.study_rules.enabled),
      after: String(p.academyEnabled),
      severity: 'schema',
    },
    {
      path: 'study_rules.zen_focus_mode',
      label: 'Study Zen Focus Mode',
      before: String(m.study_rules.zen_focus_mode),
      after: String(p.zenFocusMode),
      severity: 'info',
    },
    {
      path: 'schema.default_template',
      label: 'Default Note Template',
      before: m.schema.default_template,
      after: p.defaultTemplate,
      severity: 'schema',
    },
  ];

  if (p.requiredYaml) {
    candidates.push({
      path: 'schema.required_yaml',
      label: 'Required YAML Frontmatter',
      before: m.schema.required_yaml.join(', ') || '(none)',
      after: p.requiredYaml.join(', ') || '(none)',
      severity: 'schema',
    });
  }
  if (p.strictValidation !== undefined) {
    candidates.push({
      path: 'schema.strict_validation',
      label: 'Strict YAML Validation',
      before: String(m.schema.strict_validation),
      after: String(p.strictValidation),
      severity: 'schema',
    });
  }

  return candidates.filter((item) => item.before !== item.after);
}

/** Applies a structural preset ONLY to Scope B (`VaultManifestV4`), never mutating Scope A personal preferences. */
export function applyPresetToManifest(
  current: VaultManifestV4 | EffectiveRuntimeConfig,
  preset: WorkspacePresetEntry,
): VaultManifestV4 {
  const m = toManifestView(current);
  const p = preset.configPatch;
  return {
    ...m,
    mode: {
      primary_mode: p.primaryMode,
      starter_id: preset.id,
      preset_origin: p.presetOrigin,
    },
    canvas_defaults: {
      ...m.canvas_defaults,
      layout: p.primaryMode === 'freeform' ? 'free-force' : 'deterministic',
      solver: p.defaultSolver,
      connector_style: p.connectorStyle,
      hide_orphans: p.hideOrphanNodes,
    },
    views_defaults: {
      ...m.views_defaults,
      default_explorer_view: p.defaultView,
      default_group_by: p.reorganizeBy,
      restructure_mode: p.restructureMode,
      show_orphans: !p.hideOrphanNodes,
    },
    schema: {
      ...m.schema,
      default_template: p.defaultTemplate,
      required_yaml: p.requiredYaml ? [...p.requiredYaml] : m.schema.required_yaml,
      strict_validation:
        p.strictValidation !== undefined ? p.strictValidation : m.schema.strict_validation,
    },
    study_rules: {
      ...m.study_rules,
      enabled: p.academyEnabled,
      zen_focus_mode: p.zenFocusMode,
    },
  };
}

export const applyPresetToConfig = applyPresetToManifest;
