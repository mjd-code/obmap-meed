import type { z } from "zod";
import {
  unifiedConfigEngine,
  useUserPreferencesStore,
  serializeConfigExport,
  configExportFileName,
} from "@/domains/settings/shared/api/configIndex";
import { migrateConfigV3ToV4 } from "@/domains/settings/shared/utils/configMigratorV3ToV4";
import type { ConfigValidationError } from "@/domains/settings/shared/utils/configSchemaValidator";
import {
  buildDefaultVaultManifestV4,
  userPreferencesSchema,
  type UserPreferences,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { sidraAssetsDB } from "@/domains/vault/shared/api/SidraAssetsDB";

export interface PersonalValidationResult {
  valid: boolean;
  statusLabel: string;
  errors: ConfigValidationError[];
  parsed?: UserPreferences;
}

export interface JsonDiffEntry {
  path: string;
  before: string;
  after: string;
}

const FORBIDDEN_NON_SCOPE_A_KEYS: Record<string, string> = {
  meta: "Scope B (.sidra/config.json) — metadata vault tidak disimpan di UserPreferences.",
  mode: "Scope B (.sidra/config.json) — Workspace Mode per vault disimpan di Vault Manifest v4.",
  canvas_defaults: "Scope B (.sidra/config.json) — default kanvas milik Vault Manifest v4.",
  views_defaults: "Scope B (.sidra/config.json) — default Explorer Views milik Vault Manifest v4.",
  study_rules: "Scope B (.sidra/config.json) — aturan kurikulum milik Vault Manifest v4.",
  recommended_extensions: "Scope B (.sidra/config.json) — daftar ekstensi rekomendasi milik vault.",
  publishing: "Scope D (Server RLS) — visibilitas & publikasi dikelola server.",
  access: "Scope D (Server RLS) — anggota & hak akses dikelola server.",
};

function findKeyLine(raw: string, key: string): number | undefined {
  if (!key) return undefined;
  const lines = raw.split("\n");
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = new RegExp(`"${escaped}"\\s*:`);
  const idx = lines.findIndex((line) => rx.test(line));
  return idx >= 0 ? idx + 1 : undefined;
}

function formatPrefIssue(raw: string, issue: z.ZodIssue): ConfigValidationError {
  const parts = issue.path.map((p) => String(p));
  const property = parts.length ? parts.join(".") : "$root";
  const lastKey = parts[parts.length - 1] ?? parts[0] ?? "";
  return {
    line: findKeyLine(raw, lastKey) ?? 1,
    property,
    message: `${property}: ${issue.message}`,
  };
}

export function validateUserPreferencesJson(raw: string): PersonalValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
    return {
      valid: false,
      statusLabel: "Invalid JSON Syntax",
      errors: [{ line: 1, message: `JSON syntax error: ${msg}` }],
    };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return {
      valid: false,
      statusLabel: "Schema v4 Validation Failed",
      errors: [{ line: 1, property: "$root", message: "Root personal config must be a JSON object." }],
    };
  }

  const record = parsed as Record<string, unknown>;
  const errors: ConfigValidationError[] = [];
  for (const [key, reason] of Object.entries(FORBIDDEN_NON_SCOPE_A_KEYS)) {
    if (Object.prototype.hasOwnProperty.call(record, key)) {
      errors.push({
        line: findKeyLine(raw, key) ?? 1,
        property: key,
        message: `Key "${key}" is forbidden in Scope A UserPreferences (${reason})`,
      });
    }
  }

  const check = userPreferencesSchema.safeParse(parsed);
  if (!check.success) {
    for (const issue of check.error.issues) {
      errors.push(formatPrefIssue(raw, issue));
    }
  }

  if (errors.length > 0 || !check.success) {
    return { valid: false, statusLabel: "Scope A Schema Error", errors };
  }

  return {
    valid: true,
    statusLabel: "Valid (Scope A UserPreferences v4)",
    errors: [],
    parsed: check.data,
  };
}

export function formatUserPreferencesJson(
  raw: string,
): { ok: true; formatted: string } | { ok: false; result: PersonalValidationResult } {
  const res = validateUserPreferencesJson(raw);
  if (!res.valid || !res.parsed) return { ok: false, result: res };
  return { ok: true, formatted: JSON.stringify(res.parsed, null, 2) };
}

function stringifyLeaf(val: unknown): string {
  if (val === undefined) return "undefined";
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export function computeJsonDiffSummary(
  beforeObj: unknown,
  afterObj: unknown,
  prefix = "",
  acc: JsonDiffEntry[] = [],
): JsonDiffEntry[] {
  if (acc.length >= 100) return acc;
  if (beforeObj === afterObj) return acc;

  const isPlainObj = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);

  if (isPlainObj(beforeObj) && isPlainObj(afterObj)) {
    const keys = new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)]);
    for (const k of keys) {
      const nextPath = prefix ? `${prefix}.${k}` : k;
      computeJsonDiffSummary(beforeObj[k], afterObj[k], nextPath, acc);
      if (acc.length >= 100) break;
    }
    return acc;
  }

  const bStr = stringifyLeaf(beforeObj);
  const aStr = stringifyLeaf(afterObj);
  if (bStr !== aStr) {
    acc.push({ path: prefix || "$root", before: bStr, after: aStr });
  }
  return acc;
}

export function personalPreferencesExportFileName(): string {
  return "sidra-preferences.v4.json";
}

export function serializePersonalPreferencesExport(): string {
  const prefs = useUserPreferencesStore.getState().preferences;
  return JSON.stringify(
    { schema: "sidra-preferences-v4", exportedAt: new Date().toISOString(), userPreferences: prefs },
    null,
    2,
  );
}

export function vaultManifestExportFileName(vaultName?: string): string {
  const rawName = vaultName ?? unifiedConfigEngine.getActiveManifest().meta.name ?? "vault";
  const slug =
    rawName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "vault";
  return `${slug}.sidra-config.v4.json`;
}

export function serializeVaultManifestExport(): string {
  return JSON.stringify(unifiedConfigEngine.getActiveManifest(), null, 2);
}

export function combinedConfigBackupFileName(): string {
  return configExportFileName();
}

export function serializeCombinedConfigBackup(): string {
  return serializeConfigExport();
}

export function importPersonalPreferencesJson(raw: string): { ok: true } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Invalid JSON" };
  }
  const candidate =
    typeof parsed === "object" && parsed !== null && "userPreferences" in parsed
      ? (parsed as { userPreferences: unknown }).userPreferences
      : parsed;

  const check = userPreferencesSchema.safeParse(candidate);
  if (!check.success) {
    return {
      ok: false,
      error: check.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    };
  }
  useUserPreferencesStore.getState().setPreferences(check.data, { markCustomized: true });
  return { ok: true };
}

export async function importVaultManifestJson(
  raw: string,
): Promise<{ ok: true; migratedFromV3: boolean } | { ok: false; error: string }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Invalid JSON" };
  }
  const container = parsed as { vaultManifest?: unknown; centralConfig?: unknown };
  const rawManifest = container?.vaultManifest ?? container?.centralConfig ?? parsed;
  const migrated = migrateConfigV3ToV4(rawManifest);
  if (!migrated) {
    return { ok: false, error: "File does not contain a valid Sidra Vault Manifest (v3/v4)." };
  }
  const activeId = unifiedConfigEngine.getActiveVaultId();
  const ok = await unifiedConfigEngine.commitVaultManifest(activeId, migrated.manifest);
  if (!ok) {
    return { ok: false, error: "Failed to persist Vault Manifest." };
  }
  if (migrated.migratedFromV3 && migrated.extractedPluginKv) {
    for (const [pluginId, kvData] of Object.entries(migrated.extractedPluginKv)) {
      await sidraAssetsDB.writePluginKv(activeId, pluginId, kvData);
    }
  }
  return { ok: true, migratedFromV3: migrated.migratedFromV3 };
}

export function resetPersonalPreferencesOnly(): void {
  useUserPreferencesStore.getState().resetPreferences();
}

export async function resetActiveVaultManifestOnly(): Promise<void> {
  const current = unifiedConfigEngine.getActiveManifest();
  const fresh = buildDefaultVaultManifestV4({
    vaultId: current.meta.vault_id,
    name: current.meta.name,
  });
  await unifiedConfigEngine.commitVaultManifest(current.meta.vault_id, fresh);
  await unifiedConfigEngine.flush();
}
