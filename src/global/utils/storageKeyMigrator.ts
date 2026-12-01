/**
 * Canonical Sidra Storage Key & CSS Scope Registry (ADR-0013 / ADR-0017).
 *
 * All browser persistence uses unified `sidra-*` / `SidraConfigDB` identifiers
 * and `.sidra-themed-root` CSS scoping cleanly starting from v0.0.0.
 */

import type { StateStorage } from 'zustand/middleware';

export const SIDRA_STORAGE_KEYS = {
  IDB_CONFIG_DB: 'SidraConfigDB',
  IDB_ASSETS_DB: 'SidraAssetsDB',
  LS_CONFIG_PREFIX: 'sidra-config:',
  LS_UNIFIED_CONFIG_CACHE: 'sidra-unified-config-cache',
  LS_USER_PREFERENCES_CACHE: 'sidra-user-preferences-cache',
  LS_WORKSPACE_STATE_CACHE: 'sidra-workspace-state-cache:',
  LS_DEVICE_ID: 'sidra-device-id',
  LS_VAULT_SCHEMA: 'sidra-vault-schema',
  LS_ACTIVE_VAULT_ID: 'sidra.activeVaultId',
  LS_GRAPH_TEMPLATES: 'sidra-graph-templates',
  LS_RELEASE_STAGE_OVERRIDE: 'sidra_release_stage_override',
  CSS_THEMED_ROOT_CLASS: 'sidra-themed-root',
  SCOPED_CSS_STYLE_ID: 'sidra-custom-css-snippet',
} as const;

/** Internal symbol alias kept for existing callers; all values are canonical `sidra` keys. */
export const VK_STORAGE_KEYS = SIDRA_STORAGE_KEYS;

/**
 * Reads from `canonicalKey`, with optional fallback key promotion.
 */
export function readMigratedLocalStorageItem(
  canonicalKey: string,
  fallbackKey?: string,
): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const canonical = localStorage.getItem(canonicalKey);
    if (canonical !== null) return canonical;

    if (fallbackKey && fallbackKey !== canonicalKey) {
      const fallback = localStorage.getItem(fallbackKey);
      if (fallback !== null) {
        try {
          localStorage.setItem(canonicalKey, fallback);
        } catch {
          /* ignore quota errors during opportunistic promotion */
        }
        return fallback;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** Writes safely to the canonical `sidra-*` localStorage key. */
export function writeCanonicalLocalStorageItem(
  canonicalKey: string,
  value: string,
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(canonicalKey, value);
  } catch {
    /* ignore storage quota or private-mode errors */
  }
}

/** Removes canonical (and optional secondary) localStorage keys cleanly. */
export function removeBothLocalStorageKeys(
  canonicalKey: string,
  secondaryKey?: string,
): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(canonicalKey);
    if (secondaryKey && secondaryKey !== canonicalKey) {
      localStorage.removeItem(secondaryKey);
    }
  } catch {
    /* ignore private-mode errors */
  }
}

/**
 * Zustand `persist` StateStorage adapter backed by canonical `sidra-*` keys.
 */
export function createMigratingStateStorage(
  canonicalKey: string,
  fallbackKey?: string,
): StateStorage {
  return {
    getItem: (name: string) => {
      const targetCanonical = name || canonicalKey;
      return readMigratedLocalStorageItem(targetCanonical, fallbackKey);
    },
    setItem: (name: string, value: string) => {
      writeCanonicalLocalStorageItem(name || canonicalKey, value);
    },
    removeItem: (name: string) => {
      removeBothLocalStorageKeys(name || canonicalKey, fallbackKey);
    },
  };
}
