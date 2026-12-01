/**
 * Scope A Persistence — Global User & Device Preferences (`SidraConfigDB` + `user_settings`, `ADR-0026`).
 * Strictly decoupled from `.sidra/config.json` (Scope B) so Fork never mutates user preferences.
 */

import { supabase } from '@/global/api/supabaseClient';
import type { Json } from '@/global/api/supabaseTypes';
import {
  SIDRA_STORAGE_KEYS,
  readMigratedLocalStorageItem,
  removeBothLocalStorageKeys,
  writeCanonicalLocalStorageItem,
} from '@/global/utils/storageKeyMigrator';
import {
  userPreferencesSchema,
  type UserPreferences,
} from '@/domains/settings/shared/utils/sidraConfigV4.schema';

const DB_NAME = SIDRA_STORAGE_KEYS.IDB_CONFIG_DB;
const DB_VERSION = 2;
const STORE_NAME = 'user_preferences';
const LEGACY_STORE_NAME = 'config';
const GLOBAL_RECORD_KEY = 'global';
const CLOUD_SECTION_KEY = 'user_preferences';
const LS_KEY = SIDRA_STORAGE_KEYS.LS_USER_PREFERENCES_CACHE;
const DEVICE_KEY = SIDRA_STORAGE_KEYS.LS_DEVICE_ID;

export interface StoredUserPreferencesEnvelope {
  version: 4;
  hasCustomized: boolean;
  updatedAt: number;
  preferences: UserPreferences;
}

function getOrCreateDeviceId(): string {
  try {
    const existing = readMigratedLocalStorageItem(DEVICE_KEY);
    if (existing) return existing;
    const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}`;
    writeCanonicalLocalStorageItem(DEVICE_KEY, id);
    return id;
  } catch {
    return 'unknown-device';
  }
}

export function parsePreferencesEnvelope(raw: unknown): StoredUserPreferencesEnvelope | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<StoredUserPreferencesEnvelope>;
  if (!candidate.preferences) return null;
  const check = userPreferencesSchema.safeParse(candidate.preferences);
  if (!check.success) return null;
  return {
    version: 4,
    hasCustomized: Boolean(candidate.hasCustomized),
    updatedAt: typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt)
      ? candidate.updatedAt
      : 0,
    preferences: check.data,
  };
}

export class UserPreferencesPersistence {
  private db: IDBDatabase | null = null;
  private opening: Promise<IDBDatabase | null> | null = null;
  private deviceId = getOrCreateDeviceId();

  private open(): Promise<IDBDatabase | null> {
    if (this.db) return Promise.resolve(this.db);
    if (this.opening) return this.opening;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);

    this.opening = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(LEGACY_STORE_NAME)) {
            db.createObjectStore(LEGACY_STORE_NAME);
          }
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        request.onsuccess = () => {
          this.db = request.result;
          resolve(this.db);
        };
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return this.opening;
  }

  readLocalCacheSync(): StoredUserPreferencesEnvelope | null {
    try {
      const raw = readMigratedLocalStorageItem(LS_KEY);
      if (!raw) return null;
      return parsePreferencesEnvelope(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  writeLocalCacheSync(envelope: StoredUserPreferencesEnvelope): void {
    try {
      writeCanonicalLocalStorageItem(LS_KEY, JSON.stringify(envelope));
    } catch {
      /* ignore quota / restricted storage */
    }
  }

  clearLocalCacheSync(): void {
    removeBothLocalStorageKeys(LS_KEY);
  }

  async readIdb(): Promise<StoredUserPreferencesEnvelope | null> {
    const db = await this.open();
    if (!db || !db.objectStoreNames.contains(STORE_NAME)) {
      return this.readLocalCacheSync();
    }
    const raw = await new Promise<unknown>((resolve) => {
      try {
        const tx = db.transaction([STORE_NAME], 'readonly');
        const req = tx.objectStore(STORE_NAME).get(GLOBAL_RECORD_KEY);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return parsePreferencesEnvelope(raw) ?? this.readLocalCacheSync();
  }

  async writeIdb(envelope: StoredUserPreferencesEnvelope): Promise<void> {
    this.writeLocalCacheSync(envelope);
    const db = await this.open();
    if (!db || !db.objectStoreNames.contains(STORE_NAME)) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(structuredClone(envelope), GLOBAL_RECORD_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async clearLocalAll(): Promise<void> {
    this.clearLocalCacheSync();
    const db = await this.open();
    if (!db || !db.objectStoreNames.contains(STORE_NAME)) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(GLOBAL_RECORD_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async pullFromCloud(): Promise<StoredUserPreferencesEnvelope | null> {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) return null;

      const { data, error } = await supabase
        .from('user_settings')
        .select('version, data, updated_at')
        .eq('section', CLOUD_SECTION_KEY)
        .is('vault_id', null)
        .maybeSingle();

      if (error || !data) return null;
      const envelope = parsePreferencesEnvelope({
        version: 4,
        hasCustomized: true,
        updatedAt: new Date(data.updated_at).getTime(),
        preferences: data.data,
      });
      return envelope;
    } catch {
      return null;
    }
  }

  async pushToCloud(envelope: StoredUserPreferencesEnvelope): Promise<boolean> {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id;
      if (!userId) return false;

      const { data: existing, error: fetchError } = await supabase
        .from('user_settings')
        .select('id')
        .eq('section', CLOUD_SECTION_KEY)
        .is('vault_id', null)
        .maybeSingle();

      if (fetchError) return false;

      const payload = envelope.preferences as unknown as Json;
      if (existing?.id) {
        const { error } = await supabase
          .from('user_settings')
          .update({
            version: 4,
            data: payload,
            device_id: this.deviceId,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
        return !error;
      }

      const { error } = await supabase.from('user_settings').insert({
        user_id: userId,
        vault_id: null,
        section: CLOUD_SECTION_KEY,
        version: 4,
        data: payload,
        device_id: this.deviceId,
      });
      return !error;
    } catch {
      return false;
    }
  }
}

export const userPreferencesPersistence = new UserPreferencesPersistence();
