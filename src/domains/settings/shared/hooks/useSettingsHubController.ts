import { useCallback, useEffect, useRef } from "react";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { useVaultStore } from "@/global/stores";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";
import {
  getCategoryDefinition,
  getSubSettingDefinition,
  resolveSettingsSelection,
  type SettingsCategoryId,
  type SettingsSelection,
  type SettingsSubId,
} from "@/domains/settings/shared/utils/settingsCatalog";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useExtensionSettingsVersion } from "@sidra/sdk";

export interface UseSettingsHubControllerParams {
  active?: SettingsSubId | string;
  onSectionChange?: (section: SettingsSubId) => void;
}

function scrollToSectionAnchor(sectionId?: string): void {
  if (!sectionId || typeof document === "undefined") return;
  window.requestAnimationFrame(() => {
    const el = document.getElementById(sectionId);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

/**
 * Headless controller for `<SettingsHub />`.
 * Synchronizes Dual Navigator selection (Breadcrumb + Right Sidebar), active vault `.sidra/config.json`,
 * and anchor scrolling inside both Workspace Tab and Full Page modes.
 */
export function useSettingsHubController({
  active,
  onSectionChange,
}: UseSettingsHubControllerParams) {
  useExtensionSettingsVersion();
  const storeSelection = useSettingsHubStore((s) => s.selection);
  const syncFromInput = useSettingsHubStore((s) => s.syncFromInput);
  const storeSelectSettings = useSettingsHubStore((s) => s.selectSettings);
  const storeSelectCategory = useSettingsHubStore((s) => s.selectCategory);
  const storeSelectSectionSymbol = useSettingsHubStore((s) => s.selectSectionSymbol);
  const lastSyncedActiveRef = useRef<string | undefined>(undefined);

  // Resolve initial/changed `active` prop synchronously so initial render never mounts the wrong section.
  const selection: SettingsSelection =
    active && lastSyncedActiveRef.current !== active
      ? resolveSettingsSelection(active)
      : storeSelection;

  const rightSidebarOpen = useUIStore((s) => s.rightSidebarOpen);
  const toggleRightSidebar = useUIStore((s) => s.toggleRightSidebar);

  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const hydrateForVault = useSidraConfigStore((s) => s.hydrateForVault);

  useEffect(() => {
    if (active && lastSyncedActiveRef.current !== active) {
      lastSyncedActiveRef.current = active;
      syncFromInput(active);
    }
  }, [active, syncFromInput]);

  useEffect(() => {
    const activeVault = currentVaultId ? getVaultManager().getVault(currentVaultId) : null;
    hydrateForVault(
      currentVaultId ?? "local-default",
      activeVault?.name ?? "Sidra Vault",
    );
  }, [currentVaultId, hydrateForVault]);

  const categoryDef = getCategoryDefinition(selection.categoryId);
  const subDef = getSubSettingDefinition(selection.subSettingId);
  const activeSectionOutline =
    subDef.sections.find((sec) => sec.id === selection.sectionId) ?? subDef.sections[0];

  const handleSelectSubSetting = useCallback(
    (subId: SettingsSubId, sectionId?: string) => {
      const next: SettingsSelection = storeSelectSettings(subId, sectionId);
      onSectionChange?.(next.subSettingId);
      scrollToSectionAnchor(next.sectionId);
    },
    [storeSelectSettings, onSectionChange],
  );

  const handleSelectCategory = useCallback(
    (categoryId: SettingsCategoryId) => {
      const next = storeSelectCategory(categoryId);
      onSectionChange?.(next.subSettingId);
      scrollToSectionAnchor(next.sectionId);
    },
    [storeSelectCategory, onSectionChange],
  );

  const handleSelectSectionSymbol = useCallback(
    (sectionId: string) => {
      const next = storeSelectSectionSymbol(sectionId);
      onSectionChange?.(next.subSettingId);
      scrollToSectionAnchor(next.sectionId);
    },
    [storeSelectSectionSymbol, onSectionChange],
  );

  return {
    selection,
    categoryDef,
    subDef,
    activeSectionOutline,
    rightSidebarOpen,
    toggleRightSidebar,
    handleSelectCategory,
    handleSelectSubSetting,
    handleSelectSectionSymbol,
  };
}
