/**
 * Zero-coupling reactive bridge between Scope A (`UserPreferencesStore` in `domains/settings`)
 * and `src/global/i18n` consumers (`useTranslation`, `useInterfaceProfile`) so `global/`
 * never statically imports `domains/*`.
 */

import type { AppLocale, InterfaceProfileId } from '@/global/types/domainContracts';

export interface PreferencesSnapshot {
  locale: AppLocale;
  interfaceProfile: InterfaceProfileId;
}

type BridgeActions = {
  setLocale?: (locale: AppLocale) => void;
  setInterfaceProfile?: (profile: InterfaceProfileId) => void;
};

let snapshot: PreferencesSnapshot = {
  locale: 'en',
  interfaceProfile: 'balanced',
};

let registeredActions: BridgeActions = {};
const listeners = new Set<() => void>();

function applyDocumentAttributes(next: PreferencesSnapshot): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = next.locale;
  document.documentElement.dataset.interfaceProfile = next.interfaceProfile;
}

export function getPreferencesSnapshot(): PreferencesSnapshot {
  return snapshot;
}

export function subscribePreferencesBridge(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function syncPreferencesSnapshot(next: PreferencesSnapshot): void {
  const changed =
    snapshot.locale !== next.locale || snapshot.interfaceProfile !== next.interfaceProfile;
  snapshot = next;
  applyDocumentAttributes(next);
  if (changed) {
    for (const listener of listeners) listener();
  }
}

export function registerPreferencesBridge(actions: BridgeActions): void {
  registeredActions = { ...registeredActions, ...actions };
}

export function updateLocaleViaBridge(locale: AppLocale): void {
  if (registeredActions.setLocale) {
    registeredActions.setLocale(locale);
    return;
  }
  syncPreferencesSnapshot({ ...snapshot, locale });
}

export function updateInterfaceProfileViaBridge(interfaceProfile: InterfaceProfileId): void {
  if (registeredActions.setInterfaceProfile) {
    registeredActions.setInterfaceProfile(interfaceProfile);
    return;
  }
  syncPreferencesSnapshot({ ...snapshot, interfaceProfile });
}
