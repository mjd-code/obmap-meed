/**
 * Canonical `.sidra/config.json` Schema v4 persistence & config export helpers (`ADR-0026`).
 */

import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { validateAppConfigJson } from '@/domains/settings/shared/utils/configSchemaValidator';
import type { SidraConfigV3 } from '@/domains/settings/shared/utils/sidraConfigV3.schema';
import type { VaultManifestV4 } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import {
  SIDRA_CONFIG_REL_PATH,
  SIDRA_DIR,
  sidraBundleService,
} from '@/domains/vault/shared/api/SidraBundleService';
import { getBrandConfig } from '@/global/config/brand.config';

export const SIDRA_CONFIG_DIR = SIDRA_DIR;
export const SIDRA_CONFIG_FILENAME = SIDRA_CONFIG_REL_PATH;
export const SIDRA_CONFIG_CANONICAL_PATH = `${SIDRA_CONFIG_DIR}/${SIDRA_CONFIG_FILENAME}`;

/** Serializes Scope A (`UserPreferencesStore`) + Scope B (`VaultManifestV4`) for manual backup download. */
export function serializeConfigExport(): string {
  return JSON.stringify(
    {
      schema: 'sidra-config-export-v4',
      exportedAt: new Date().toISOString(),
      userPreferences: useUserPreferencesStore.getState().preferences,
      vaultManifest: unifiedConfigEngine.getActiveManifest(),
    },
    null,
    2,
  );
}

export function configExportFileName(): string {
  return `${getBrandConfig().slug}-config-${new Date().toISOString().slice(0, 10)}.json`;
}

/** Saves validated `.sidra/config.json` Schema v4 (or upgrades v3) into SidraAssetsDB and optional folder handle. */
export async function saveVaultSidraConfig(
  vaultId: string,
  config: VaultManifestV4 | SidraConfigV3,
  rootHandle?: FileSystemDirectoryHandle | null,
): Promise<boolean> {
  return unifiedConfigEngine.commitVaultConfig(vaultId, config, rootHandle);
}

/** Loads `.sidra/config.json` Schema v4 (auto-migrating v3 if encountered) from mounted folder or SidraAssetsDB. */
export async function loadVaultSidraConfig(
  vaultId: string,
  vaultName = 'Sidra Vault',
  rootHandle?: FileSystemDirectoryHandle | null,
): Promise<VaultManifestV4> {
  return unifiedConfigEngine.hydrateVault(vaultId, vaultName, rootHandle);
}

/** Synchronous local save backed by UnifiedConfigEngine + SidraAssetsDB. */
export function saveVaultSidraConfigToLocal(
  vaultId: string,
  config: VaultManifestV4 | SidraConfigV3,
): boolean {
  if (!vaultId) return false;
  return unifiedConfigEngine.commitVaultConfigSync(vaultId, config);
}

/** Synchronous local load backed by UnifiedConfigEngine cache & Schema v4 defaults. */
export function loadVaultSidraConfigFromLocal(
  vaultId: string,
  vaultName = 'Sidra Vault',
): VaultManifestV4 {
  return unifiedConfigEngine.getCachedVaultManifest(vaultId, vaultName);
}

/** Writes validated `.sidra/config.json` Schema v4 into a mounted FileSystemDirectoryHandle. */
export async function writeVaultManifestToDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle | null | undefined,
  manifest: VaultManifestV4,
): Promise<boolean> {
  if (!rootHandle) return false;
  const serialized = JSON.stringify(manifest, null, 2);
  const check = validateAppConfigJson(serialized);
  if (!check.valid) return false;
  return sidraBundleService.writeFileToDirectoryHandle(
    rootHandle,
    SIDRA_CONFIG_REL_PATH,
    serialized,
  );
}

/** Reads and validates `.sidra/config.json` Schema v4 from a mounted folder handle. */
export async function readVaultManifestFromDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle | null | undefined,
): Promise<VaultManifestV4 | null> {
  if (!rootHandle) return null;
  const raw = await sidraBundleService.readFileFromDirectoryHandle(
    rootHandle,
    SIDRA_CONFIG_REL_PATH,
    false,
  );
  if (typeof raw !== 'string') return null;
  const check = validateAppConfigJson(raw);
  return check.valid && check.parsed ? check.parsed : null;
}
