import type { z } from 'zod';
import {
  vaultManifestV4Schema,
  type VaultManifestV4,
} from './sidraConfigV4.schema';

export const REQUIRED_CONFIG_SECTIONS = [
  'meta',
  'mode',
  'canvas_defaults',
  'views_defaults',
  'schema',
  'study_rules',
  'recommended_extensions',
] as const;

export const FORBIDDEN_NON_SCOPE_B_KEYS: Record<string, string> = {
  appearance: 'Scope A (UserPreferencesStore) — tema, font, chrome & a11y tidak disimpan di Vault Manifest v4.',
  hotkeys: 'Scope A (UserPreferencesStore) — pintasan pribadi disimpan di UserPreferencesStore.',
  locale: 'Scope A (UserPreferencesStore) — bahasa UI tidak disimpan di Vault Manifest v4.',
  settingsTier: 'Scope A (UserPreferencesStore) — level Essentials/Advanced tidak disimpan di Vault Manifest v4.',
  safe_mode: 'Scope A (UserPreferencesStore) — Safe Mode milik perangkat/user.',
  extensions: 'Gunakan `recommended_extensions[]` di v4; KV plugin dipindah ke Scope C (`SidraAssetsDB.plugin_kv`).',
  plugin_configs: 'Scope C (`SidraAssetsDB.plugin_kv`) — state runtime plugin dilarang masuk `.sidra/config.json`.',
  publishing: 'Scope D (Server RLS) — status publikasi diatur dari metadata server, bukan Vault Manifest v4.',
  access: 'Scope D (Server RLS) — peran kolaborator diatur dari kebijakan RLS server.',
};

export const VALID_PRIMARY_MODES = ['freeform', 'atlas', 'studio', 'study', 'academy'] as const;
export const VALID_DEEP_EXPLORER_VIEWS = ['graph', 'diagram', 'table', 'cards', 'tree'] as const;
export const VALID_REORGANIZE_BY = ['hierarchy', 'properties', 'tags', 'backlinks', 'keywords'] as const;
export const VALID_RESTRUCTURE_MODES = ['virtual_grouping', 'physical_file_sync'] as const;
export const VALID_SOLVERS = ['mindmap', 'fishbone', 'timeline', 'argument-map', 'skill-tree'] as const;
export const VALID_CONNECTORS = ['bezier', 'orthogonal', 'straight'] as const;
export const VALID_LENSES = ['atlas', 'publication', 'course', 'template'] as const;
export const VALID_VISIBILITY = ['public_listed', 'public_unlisted', 'shared', 'private'] as const;

export interface ConfigValidationError {
  line?: number;
  property?: string;
  message: string;
}

export interface ConfigValidationResult {
  valid: boolean;
  statusLabel: string;
  errors: ConfigValidationError[];
  parsed?: VaultManifestV4;
}

export interface SchemaHelpTopic {
  block: (typeof REQUIRED_CONFIG_SECTIONS)[number];
  title: string;
  description: string;
  exampleKeys: string[];
}

export const SCHEMA_V4_HELP_DOCS: readonly SchemaHelpTopic[] = [
  {
    block: 'meta',
    title: '1. meta — Identitas Vault & Konstitusi @sidra/sdk',
    description: 'Menetapkan schema_version (4), vault_id, name, path kanonik .sidra/config.json, kontrak @sidra/sdk, dan default_license.',
    exampleKeys: ['schema_version', 'vault_id', 'name', 'config_path', 'sdk', 'default_license'],
  },
  {
    block: 'mode',
    title: '2. mode — Primary Workspace Mode & Starter ID',
    description: 'Menentukan primary_mode (freeform | atlas | studio | study), starter_id, dan preset_origin.',
    exampleKeys: ['primary_mode', 'starter_id', 'preset_origin'],
  },
  {
    block: 'canvas_defaults',
    title: '3. canvas_defaults — Free-Force & Deterministic Solvers',
    description: 'Mengatur layout (free-force | deterministic), solver deterministik, connector_style, hide_orphans, dan parameter fisika graf.',
    exampleKeys: ['layout', 'solver', 'connector_style', 'hide_orphans', 'repulsion_force'],
  },
  {
    block: 'views_defaults',
    title: '4. views_defaults — Explorer Views, Grouping & Restructure',
    description: 'Default tampilan Explorer (graph | diagram | table | cards | tree), grouping, restructure_mode, default_depth, dan filter.',
    exampleKeys: ['default_explorer_view', 'default_group_by', 'restructure_mode', 'default_depth'],
  },
  {
    block: 'schema',
    title: '5. schema — Templates Directory, YAML & Siklus Epistemik',
    description: 'Direktori .sidra/templates, default_template, daftar required_yaml per vault, epistemic_stages, dan strict_validation.',
    exampleKeys: ['templates_dir', 'default_template', 'required_yaml', 'epistemic_stages', 'strict_validation'],
  },
  {
    block: 'study_rules',
    title: '6. study_rules — Aturan Kurikulum & Conditioning Learner',
    description: 'Mengatur status enabled, conditioning_mode (guided_gate | soft_preview | strict_click_block), batas submisi, dan hierarki Study.',
    exampleKeys: ['enabled', 'conditioning_mode', 'max_files_per_submission', 'auto_collapse_locked_branches'],
  },
  {
    block: 'recommended_extensions',
    title: '7. recommended_extensions — Rekomendasi Plugin @sidra/sdk',
    description: 'Daftar ID ekstensi @sidra/sdk yang direkomendasikan untuk vault ini (state KV plugin tersimpan terpisah di SidraAssetsDB plugin_kv).',
    exampleKeys: ['org.sidra.community.word-stats'],
  },
];

function extractJsonErrorLine(raw: string, error: unknown): number | undefined {
  if (!(error instanceof Error)) return undefined;
  const lineMatch = error.message.match(/line\s+(\d+)/i);
  if (lineMatch) return Number(lineMatch[1]);
  const posMatch = error.message.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    if (!Number.isNaN(pos)) return raw.slice(0, pos).split('\n').length;
  }
  const tokenMatch = error.message.match(/Unexpected token '(.)'/i);
  if (tokenMatch) {
    const idx = raw.indexOf(tokenMatch[1], raw.search(/\S/) + 1);
    if (idx >= 0) return raw.slice(0, idx).split('\n').length;
  }
  return Math.max(1, raw.trimEnd().split('\n').length);
}

function findPropertyLine(raw: string, key: string): number | undefined {
  if (!key) return undefined;
  const lines = raw.split('\n');
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`"${escaped}"\\s*:`);
  const index = lines.findIndex((line) => regex.test(line));
  return index >= 0 ? index + 1 : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatZodIssue(raw: string, issue: z.ZodIssue): ConfigValidationError {
  const pathParts = issue.path.map((seg) => String(seg));
  const property = pathParts.length > 0 ? pathParts.join('.') : '$root';
  const lookupKey = pathParts[pathParts.length - 1] ?? pathParts[0] ?? '';
  const line = findPropertyLine(raw, lookupKey) ?? (pathParts.length === 1 ? 1 : undefined);
  return {
    line,
    property,
    message: `${property}: ${issue.message}`,
  };
}

export function validateAppConfigJson(raw: string): ConfigValidationResult {
  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(raw);
  } catch (err) {
    const line = extractJsonErrorLine(raw, err);
    const msg = err instanceof Error ? err.message : 'Sintaks JSON tidak valid.';
    return {
      valid: false,
      statusLabel: 'Invalid JSON Syntax',
      errors: [{ line, message: `JSON syntax error: ${msg}` }],
    };
  }

  if (!isRecord(parsedUnknown)) {
    return {
      valid: false,
      statusLabel: 'Schema v4 Validation Failed',
      errors: [
        {
          line: 1,
          property: '$root',
          message: 'Root .sidra/config.json harus berupa objek JSON.',
        },
      ],
    };
  }

  const errors: ConfigValidationError[] = [];
  const handledKeys = new Set<string>();

  for (const [forbiddenKey, reason] of Object.entries(FORBIDDEN_NON_SCOPE_B_KEYS)) {
    if (Object.prototype.hasOwnProperty.call(parsedUnknown, forbiddenKey)) {
      handledKeys.add(forbiddenKey);
      errors.push({
        line: findPropertyLine(raw, forbiddenKey) ?? 1,
        property: forbiddenKey,
        message: `Kunci "${forbiddenKey}" dilarang di Vault Manifest v4 (${reason})`,
      });
    }
  }

  for (const section of REQUIRED_CONFIG_SECTIONS) {
    const val = parsedUnknown[section];
    const isValidContainer =
      section === 'recommended_extensions' ? Array.isArray(val) : isRecord(val);
    if (!isValidContainer) {
      handledKeys.add(section);
      errors.push({
        line: findPropertyLine(raw, section) ?? 1,
        property: section,
        message:
          section === 'recommended_extensions'
            ? 'Blok wajib "recommended_extensions" tidak ditemukan atau bukan array JSON.'
            : `Blok wajib "${section}" tidak ditemukan atau bukan objek.`,
      });
    }
  }

  const zodResult = vaultManifestV4Schema.safeParse(parsedUnknown);
  if (!zodResult.success) {
    for (const issue of zodResult.error.issues) {
      const topSection = String(issue.path[0] ?? '');
      if (issue.path.length === 1 && handledKeys.has(topSection)) {
        continue;
      }
      if (issue.code === 'unrecognized_keys' && Array.isArray(issue.keys)) {
        for (const k of issue.keys) {
          if (handledKeys.has(k)) continue;
          errors.push({
            line: findPropertyLine(raw, k) ?? 1,
            property: issue.path.length > 0 ? `${issue.path.join('.')}.${k}` : k,
            message: FORBIDDEN_NON_SCOPE_B_KEYS[k] ?? `Kunci tidak dikenal di Schema v4: "${k}".`,
          });
        }
        continue;
      }
      errors.push(formatZodIssue(raw, issue));
    }
  }

  if (errors.length > 0 || !zodResult.success) {
    return {
      valid: false,
      statusLabel: 'Schema v4 Validation Failed',
      errors,
    };
  }

  return {
    valid: true,
    statusLabel: 'Valid (.sidra/config.json Schema v4)',
    errors: [],
    parsed: zodResult.data,
  };
}

export function formatAppConfigJson(
  raw: string,
): { ok: true; formatted: string } | { ok: false; result: ConfigValidationResult } {
  const result = validateAppConfigJson(raw);
  if (!result.valid || !result.parsed) return { ok: false, result };
  return { ok: true, formatted: JSON.stringify(result.parsed, null, 2) };
}

export const validateSidraConfigJson = validateAppConfigJson;
export const formatSidraConfigJson = formatAppConfigJson;
