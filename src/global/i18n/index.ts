import { useSyncExternalStore } from 'react';
import { en, type TranslationKey, type HelpTopicId } from '@/global/i18n/en';
import { id } from '@/global/i18n/id';
import {
  getPreferencesSnapshot,
  subscribePreferencesBridge,
  updateInterfaceProfileViaBridge,
  updateLocaleViaBridge,
} from '@/global/i18n/preferencesBridge';
import type { AppLocale, InterfaceProfileId } from '@/global/types/domainContracts';

export { en, id, type TranslationKey, type HelpTopicId };
export type { AppLocale, InterfaceProfileId };

const DICTIONARIES: Record<AppLocale, Record<TranslationKey, string>> = { en, id };

export function translate(
  key: TranslationKey,
  locale: AppLocale = 'en',
  vars?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[locale] ?? en;
  let template = dict[key] ?? en[key];
  if (vars) {
    for (const [varKey, varVal] of Object.entries(vars)) {
      template = template.replace(new RegExp(`\\{${varKey}\\}`, 'g'), String(varVal));
    }
  }
  return template;
}

export function useTranslation() {
  const snapshot = useSyncExternalStore(
    subscribePreferencesBridge,
    getPreferencesSnapshot,
    getPreferencesSnapshot,
  );
  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(key, snapshot.locale, vars);

  return {
    t,
    locale: snapshot.locale,
    setLocale: updateLocaleViaBridge,
  };
}

export function useInterfaceProfile() {
  const snapshot = useSyncExternalStore(
    subscribePreferencesBridge,
    getPreferencesSnapshot,
    getPreferencesSnapshot,
  );
  return {
    interfaceProfile: snapshot.interfaceProfile,
    setInterfaceProfile: updateInterfaceProfileViaBridge,
  };
}
