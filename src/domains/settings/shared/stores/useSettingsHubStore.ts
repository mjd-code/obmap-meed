import { create } from "zustand";
import {
  getSubSettingsByCategory,
  normalizeSettingsSelection,
  resolveSettingsSelection,
  type SettingsCategoryId,
  type SettingsSelection,
  type SettingsSubId,
} from "@/domains/settings/shared/utils/settingsCatalog";

interface SettingsHubState {
  selection: SettingsSelection;
  searchQuery: string;
  selectSettings: (subSettingId: SettingsSubId, sectionId?: string) => SettingsSelection;
  selectCategory: (categoryId: SettingsCategoryId) => SettingsSelection;
  selectSectionSymbol: (sectionId: string) => SettingsSelection;
  syncFromInput: (input?: string, sectionId?: string) => SettingsSelection;
  setSearchQuery: (query: string) => void;
  reset: () => void;
}

const DEFAULT_SELECTION: SettingsSelection = normalizeSettingsSelection("personal_profile");

export const useSettingsHubStore = create<SettingsHubState>((set, get) => ({
  selection: DEFAULT_SELECTION,
  searchQuery: "",

  selectSettings: (subSettingId, sectionId) => {
    const next = normalizeSettingsSelection(subSettingId, sectionId);
    set({ selection: next });
    return next;
  },

  selectCategory: (categoryId) => {
    const current = get().selection;
    if (current.categoryId === categoryId) return current;
    const firstSub = getSubSettingsByCategory(categoryId)[0];
    const next = normalizeSettingsSelection(firstSub.id);
    set({ selection: next });
    return next;
  },

  selectSectionSymbol: (sectionId) => {
    const current = get().selection;
    const next = normalizeSettingsSelection(current.subSettingId, sectionId);
    set({ selection: next });
    return next;
  },

  syncFromInput: (input, sectionId) => {
    const next = resolveSettingsSelection(input, sectionId);
    const current = get().selection;
    if (
      current.categoryId === next.categoryId &&
      current.subSettingId === next.subSettingId &&
      current.sectionId === next.sectionId
    ) {
      return current;
    }
    set({ selection: next });
    return next;
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  reset: () => set({ selection: DEFAULT_SELECTION, searchQuery: "" }),
}));
