/**
 * Scope A — `UserPreferencesStore` (`ADR-0026`).
 *
 * Single source of truth for user- and device-scoped preferences (`appearance`,
 * `fonts`, `accessibility`, `hotkeys`, `safe_mode`, `chrome`, `locale`, `settingsTier`).
 * Intentionally independent of `UnifiedConfigEngine` to prevent import cycles and
 * guarantee Fork NEVER overwrites personal preferences.
 */

import { create } from 'zustand';
import {
  userPreferencesPersistence,
  type StoredUserPreferencesEnvelope,
} from '@/domains/settings/shared/api/UserPreferencesPersistence';
import type { ExtractedUserPreferencesV3 } from '@/domains/settings/shared/utils/configMigratorV3ToV4';
import type { ConfigSyncState } from '@/domains/settings/shared/utils/config.types';
import {
  registerPreferencesBridge,
  syncPreferencesSnapshot,
} from '@/global/i18n/preferencesBridge';
import {
  buildDefaultUserPreferences,
  userPreferencesSchema,
  type AppearanceConfigBlock,
  type AppLocale,
  type InterfaceProfileId,
  type SettingsTier,
  type UserPreferences,
} from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import { applyInterfaceProfilePresetToAppearance } from '@/domains/settings/shared/utils/interfaceProfilePresets';

type PreferencesListener = (preferences: UserPreferences) => void;
const externalListeners = new Set<PreferencesListener>();

export function subscribeUserPreferences(listener: PreferencesListener): () => void {
  externalListeners.add(listener);
  return () => externalListeners.delete(listener);
}

function notifyExternalListeners(preferences: UserPreferences): void {
  for (const listener of externalListeners) {
    try {
      listener(preferences);
    } catch (err) {
      console.warn('[UserPreferencesStore] Listener failed:', err);
    }
  }
}

let pendingPersist: Promise<void> = Promise.resolve();

function queueLocalPersist(envelope: StoredUserPreferencesEnvelope): void {
  userPreferencesPersistence.writeLocalCacheSync(envelope);
  pendingPersist = pendingPersist
    .then(() => userPreferencesPersistence.writeIdb(envelope))
    .catch(() => {});
}

export interface UserPreferencesState {
  preferences: UserPreferences;
  hasCustomized: boolean;
  updatedAt: number;
  syncState: ConfigSyncState;

  hydrateSync: () => UserPreferences;
  hydrateAsync: () => Promise<UserPreferences>;
  pullFromCloud: () => Promise<boolean>;
  flush: () => Promise<void>;

  /** First-import v3 seed: writes ONLY when user has not yet customized Scope A. */
  seedFromLegacyV3IfUncustomized: (extracted: ExtractedUserPreferencesV3) => boolean;

  setPreferences: (next: UserPreferences, options?: { markCustomized?: boolean; syncCloud?: boolean }) => boolean;
  updateAppearance: (
    updater: (draft: AppearanceConfigBlock) => void,
    options?: { markCustomized?: boolean },
  ) => void;
  patchAppearance: (patch: Partial<AppearanceConfigBlock>) => void;

  setHotkeys: (hotkeys: Record<string, string>) => void;
  setHotkey: (commandId: string, combo: string) => void;
  resetHotkey: (commandId: string) => void;
  resetAllHotkeys: () => void;

  setSafeMode: (enabled: boolean) => void;
  setLocale: (locale: AppLocale) => void;
  setSettingsTier: (tier: SettingsTier) => void;
  setInterfaceProfile: (interfaceProfile: InterfaceProfileId) => void;
  setOfferWorkspaceSetupOnNewVault: (enabled: boolean) => void;
  updateChromeAndMarkCustom: (updater: (chrome: AppearanceConfigBlock['chrome']) => void) => void;
  customizeEditorToolbar: (
    patch: Partial<
      Pick<AppearanceConfigBlock['editor']['toolbar'], 'show_toolbar' | 'show_properties' | 'show_word_count'>
    >,
  ) => void;
  resetPreferences: () => void;
}

export const useUserPreferencesStore = create<UserPreferencesState>((set, get) => {
  const commit = (
    nextRaw: UserPreferences,
    options?: { markCustomized?: boolean; syncCloud?: boolean },
  ): boolean => {
    const check = userPreferencesSchema.safeParse(nextRaw);
    if (!check.success) return false;
    const nextPrefs = check.data;
    const updatedAt = Date.now();
    const hasCustomized = options?.markCustomized ?? true;

    set({
      preferences: nextPrefs,
      hasCustomized,
      updatedAt,
      syncState: {
        ...get().syncState,
        status: 'saved',
        lastSyncedAt: updatedAt,
        error: null,
        hydrated: true,
      },
    });

    const envelope: StoredUserPreferencesEnvelope = {
      version: 4,
      hasCustomized,
      updatedAt,
      preferences: nextPrefs,
    };
    queueLocalPersist(envelope);
    if (options?.syncCloud !== false) {
      pendingPersist = pendingPersist
        .then(() => userPreferencesPersistence.pushToCloud(envelope))
        .then(() => undefined)
        .catch(() => {});
    }

    notifyExternalListeners(nextPrefs);
    syncPreferencesSnapshot({
      locale: nextPrefs.locale,
      interfaceProfile: nextPrefs.interfaceProfile,
    });
    return true;
  };

  return {
    preferences: buildDefaultUserPreferences(),
    hasCustomized: false,
    updatedAt: 0,
    syncState: {
      status: 'idle',
      lastSyncedAt: null,
      error: null,
      hydrated: false,
    },

    hydrateSync: () => {
      const cached = userPreferencesPersistence.readLocalCacheSync();
      if (cached) {
        set({
          preferences: cached.preferences,
          hasCustomized: cached.hasCustomized,
          updatedAt: cached.updatedAt,
          syncState: {
            status: 'idle',
            lastSyncedAt: cached.updatedAt || null,
            error: null,
            hydrated: true,
          },
        });
        notifyExternalListeners(cached.preferences);
        syncPreferencesSnapshot({
          locale: cached.preferences.locale,
          interfaceProfile: cached.preferences.interfaceProfile,
        });
        return cached.preferences;
      }

      set((state) => ({
        syncState: {
          ...state.syncState,
          hydrated: true,
        },
      }));
      return get().preferences;
    },

    hydrateAsync: async () => {
      const idbEnvelope = await userPreferencesPersistence.readIdb();
      const state = get();
      if (idbEnvelope && idbEnvelope.updatedAt > state.updatedAt) {
        set({
          preferences: idbEnvelope.preferences,
          hasCustomized: idbEnvelope.hasCustomized,
          updatedAt: idbEnvelope.updatedAt,
          syncState: {
            status: 'idle',
            lastSyncedAt: idbEnvelope.updatedAt || null,
            error: null,
            hydrated: true,
          },
        });
        notifyExternalListeners(idbEnvelope.preferences);
        syncPreferencesSnapshot({
          locale: idbEnvelope.preferences.locale,
          interfaceProfile: idbEnvelope.preferences.interfaceProfile,
        });
        return idbEnvelope.preferences;
      }

      set((s) => ({
        syncState: {
          ...s.syncState,
          hydrated: true,
        },
      }));
      return get().preferences;
    },

    pullFromCloud: async () => {
      const cloud = await userPreferencesPersistence.pullFromCloud();
      if (!cloud) return false;
      if (cloud.updatedAt > get().updatedAt) {
        set({
          preferences: cloud.preferences,
          hasCustomized: true,
          updatedAt: cloud.updatedAt,
          syncState: {
            status: 'saved',
            lastSyncedAt: cloud.updatedAt,
            error: null,
            hydrated: true,
          },
        });
        queueLocalPersist(cloud);
        notifyExternalListeners(cloud.preferences);
        syncPreferencesSnapshot({
          locale: cloud.preferences.locale,
          interfaceProfile: cloud.preferences.interfaceProfile,
        });
        return true;
      }
      return false;
    },

    flush: async () => {
      await pendingPersist;
    },

    seedFromLegacyV3IfUncustomized: (extracted) => {
      if (get().hasCustomized) return false;
      const current = get().preferences;
      const seeded: UserPreferences = {
        ...current,
        schema_version: 4,
        appearance: structuredClone(extracted.appearance),
        hotkeys: structuredClone(extracted.hotkeys ?? {}),
        safe_mode: Boolean(extracted.safe_mode),
      };
      return commit(seeded, { markCustomized: false, syncCloud: false });
    },

    setPreferences: (next, options) => commit(next, options),

    updateAppearance: (updater, options) => {
      const next = structuredClone(get().preferences);
      updater(next.appearance);
      commit(next, { markCustomized: options?.markCustomized ?? true });
    },

    patchAppearance: (patch) => {
      const current = get().preferences;
      const next: UserPreferences = {
        ...current,
        appearance: {
          ...current.appearance,
          ...patch,
        },
      };
      commit(next, { markCustomized: true });
    },

    setHotkeys: (hotkeys) => {
      const current = get().preferences;
      commit({ ...current, hotkeys: structuredClone(hotkeys) }, { markCustomized: true });
    },

    setHotkey: (commandId, combo) => {
      const next = structuredClone(get().preferences);
      next.hotkeys[commandId] = combo;
      commit(next, { markCustomized: true });
    },

    resetHotkey: (commandId) => {
      const next = structuredClone(get().preferences);
      delete next.hotkeys[commandId];
      commit(next, { markCustomized: true });
    },

    resetAllHotkeys: () => {
      const current = get().preferences;
      commit({ ...current, hotkeys: {} }, { markCustomized: true });
    },

    setSafeMode: (enabled) => {
      const current = get().preferences;
      commit({ ...current, safe_mode: enabled }, { markCustomized: true });
    },

    setLocale: (locale) => {
      const current = get().preferences;
      commit({ ...current, locale }, { markCustomized: true });
    },

    setSettingsTier: (settingsTier) => {
      const current = get().preferences;
      commit({ ...current, settingsTier }, { markCustomized: true });
    },

    setInterfaceProfile: (interfaceProfile) => {
      const current = get().preferences;
      if (interfaceProfile === 'custom') {
        commit({ ...current, interfaceProfile: 'custom' }, { markCustomized: true });
        return;
      }
      const nextAppearance = applyInterfaceProfilePresetToAppearance(
        current.appearance,
        interfaceProfile,
      );
      commit(
        { ...current, interfaceProfile, appearance: nextAppearance },
        { markCustomized: true },
      );
    },

    setOfferWorkspaceSetupOnNewVault: (offerWorkspaceSetupOnNewVault) => {
      const current = get().preferences;
      commit({ ...current, offerWorkspaceSetupOnNewVault }, { markCustomized: true });
    },

    updateChromeAndMarkCustom: (updater) => {
      const next = structuredClone(get().preferences);
      updater(next.appearance.chrome);
      next.interfaceProfile = 'custom';
      commit(next, { markCustomized: true });
    },

    customizeEditorToolbar: (patch) => {
      const next = structuredClone(get().preferences);
      next.appearance.editor.toolbar = {
        ...next.appearance.editor.toolbar,
        ...patch,
      };
      next.interfaceProfile = 'custom';
      commit(next, { markCustomized: true });
    },

    resetPreferences: () => {
      const fresh = buildDefaultUserPreferences();
      set({
        preferences: fresh,
        hasCustomized: false,
        updatedAt: 0,
        syncState: {
          status: 'idle',
          lastSyncedAt: null,
          error: null,
          hydrated: false,
        },
      });
      userPreferencesPersistence.clearLocalCacheSync();
      pendingPersist = pendingPersist
        .then(() => userPreferencesPersistence.clearLocalAll())
        .catch(() => {});
      notifyExternalListeners(fresh);
      syncPreferencesSnapshot({
        locale: fresh.locale,
        interfaceProfile: fresh.interfaceProfile,
      });
    },
  };
});

registerPreferencesBridge({
  setLocale: (locale) => useUserPreferencesStore.getState().setLocale(locale),
  setInterfaceProfile: (profile) =>
    useUserPreferencesStore.getState().setInterfaceProfile(profile),
});

syncPreferencesSnapshot({
  locale: useUserPreferencesStore.getState().preferences.locale,
  interfaceProfile: useUserPreferencesStore.getState().preferences.interfaceProfile,
});
