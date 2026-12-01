/**
 * Unified Workspace Settings Host (Fase 5D-2 — Setup 1 · Personal 8 · Vault 8).
 * Dual Navigator: Interactive Breadcrumb Outline + Synchronized Right Sidebar (`WorkspaceSettingsNav`).
 */

import { Network, Pencil, RefreshCw } from "lucide-react";
import { ScrollArea } from "@/global/ui/scroll-area";
import { AccountSettings } from "@/domains/settings/components/SettingsAccountSection";
import { SettingsAccountSessionsSection } from "@/domains/settings/components/SettingsAccountSessionsSection";
import { SettingsAppearanceSection } from "@/domains/settings/components/SettingsAppearanceSection";
import { SettingsBreadcrumbBar } from "@/domains/settings/components/SettingsBreadcrumbBar";
import { SettingsCentralConfigSection } from "@/domains/settings/components/SettingsCentralConfigSection";
import { EditorSettingsContent } from "@/domains/settings/components/SettingsEditorTabs";
import { DynamicExtensionSettingsList } from "@/domains/settings/components/SettingsExtensionHostPanel";
import { SettingsDeepExplorerConfigSection } from "@/domains/settings/components/SettingsDeepExplorerConfigSection";
import { GraphEngineSettings } from "@/domains/settings/components/SettingsGraphEngineSection";
import { SettingsHotkeysPanel } from "@/domains/settings/components/SettingsHotkeysPanel";
import { SettingsPageHeader } from "@/domains/settings/components/SettingsPageHeader";
import { SettingsPersonalAdvancedSection } from "@/domains/settings/components/SettingsPersonalAdvancedSection";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { SettingsVaultPublishSection } from "@/domains/settings/components/SettingsVaultPublishSection";
import { VaultSettings } from "@/domains/settings/components/SettingsVaultSection";
import { SettingsVcsHistoryPanel } from "@/domains/settings/components/SettingsVcsHistoryPanel";
import { SettingsWorkspaceChromePanel } from "@/domains/settings/components/SettingsWorkspaceChromePanel";
import { SettingsWorkspacePresetSection } from "@/domains/settings/components/SettingsWorkspacePresetSection";
import { SyncPanel } from "@/domains/settings/components/SettingsSyncPanel";
import { WorkspaceSetupView } from "@/domains/settings/components/WorkspaceSetupView";
import { useSettingsHubController } from "@/domains/settings/shared/hooks/useSettingsHubController";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import type { SettingsSubId } from "@/domains/settings/shared/utils/settingsCatalog";

export interface SettingsHubProps {
  active?: SettingsSubId | string;
  mode?: "workspace_tab" | "full_page";
  onSectionChange?: (section: SettingsSubId) => void;
}

export function SettingsHub({
  active = "personal_profile",
  mode = "workspace_tab",
  onSectionChange,
}: SettingsHubProps) {
  const ctrl = useSettingsHubController({ active, onSectionChange });
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const settingsTier = useUserPreferencesStore((s) => s.preferences.settingsTier);
  const subId = ctrl.selection.subSettingId;

  return (
    <div
      className="flex h-full min-h-0 flex-col bg-background"
      data-settings-mode={mode}
      data-sub-setting-id={subId}
      data-settings-tier={settingsTier}
      data-settings-scope={ctrl.subDef.scope}
    >
      <SettingsBreadcrumbBar
        mode={mode}
        selection={ctrl.selection}
        categoryDef={ctrl.categoryDef}
        subDef={ctrl.subDef}
        activeSectionOutline={ctrl.activeSectionOutline}
        rightSidebarOpen={ctrl.rightSidebarOpen}
        onToggleRightSidebar={ctrl.toggleRightSidebar}
        onSelectCategory={ctrl.handleSelectCategory}
        onSelectSubSetting={ctrl.handleSelectSubSetting}
        onSelectSectionSymbol={ctrl.handleSelectSectionSymbol}
      />

      <ScrollArea className="flex-1 min-h-0">
        <div className="mx-auto w-full max-w-5xl p-4 sm:p-6 pb-28 md:pb-10 space-y-6">
          <SettingsPageHeader subDef={ctrl.subDef} vaultName={vaultName} />

          {subId === "workspace_setup" && <WorkspaceSetupView mode="settings_embedded" />}

          {subId === "personal_profile" && (
            <div id="identity-profile">
              <AccountSettings initialTab="profile" hideTabs />
            </div>
          )}

          {subId === "personal_security" && (
            <div id="password-reset">
              <AccountSettings initialTab="security" hideTabs />
            </div>
          )}

          {subId === "personal_sessions" && <SettingsAccountSessionsSection />}

          {subId === "personal_appearance" && (
            <div id="global-theme-app">
              <SettingsAppearanceSection />
            </div>
          )}

          {subId === "personal_reading_editor" && (
            <SettingsSectionCard
              id="editor-typography-typing"
              icon={Pencil}
              title="Reading & Editor Options"
              description="Document View defaults (Read/Edit/Source), spacing, reading width, writing assist, and formatting bar."
            >
              <EditorSettingsContent />
            </SettingsSectionCard>
          )}

          {subId === "personal_layout" && <SettingsWorkspaceChromePanel />}

          {subId === "personal_keyboard" && <SettingsHotkeysPanel />}

          {subId === "personal_advanced" && <SettingsPersonalAdvancedSection />}

          {subId === "vault_overview" && (
            <div id="cross-vault-stats">
              <VaultSettings initialTab="vaults" hideTabs />
            </div>
          )}

          {subId === "vault_mode_templates" && (
            <div className="space-y-6">
              <SettingsWorkspacePresetSection />
              <SettingsDeepExplorerConfigSection sectionGroup="rules" />
            </div>
          )}

          {subId === "vault_canvas_views" && (
            <div className="space-y-6">
              <SettingsSectionCard
                id="graph-mode-d3"
                icon={Network}
                title="Visual Engine Defaults"
                description="Free-Force D3 physics, deterministic solvers, node styling, links, and Canvas metrics."
              >
                <GraphEngineSettings />
              </SettingsSectionCard>
              <SettingsDeepExplorerConfigSection sectionGroup="explorer" />
            </div>
          )}

          {subId === "vault_sharing" && (
            <SettingsVaultPublishSection activeSectionId={ctrl.selection.sectionId} />
          )}

          {subId === "vault_versions" && (
            <div className="space-y-6">
              <SettingsVcsHistoryPanel />
              <SettingsSectionCard
                id="writing-assistant-sync"
                icon={RefreshCw}
                title="System & Offline Cloud Sync"
                description="Cloud connectivity status, local IndexedDB upload queue, and offline cache management."
              >
                <SyncPanel embedded />
              </SettingsSectionCard>
            </div>
          )}

          {subId === "vault_import_export" && (
            <div id="import-vault">
              <VaultSettings initialTab="import-export" hideTabs />
            </div>
          )}

          {subId === "vault_advanced" && <SettingsCentralConfigSection />}

          {subId !== "vault_advanced" && <DynamicExtensionSettingsList subSettingId={subId} />}
        </div>
      </ScrollArea>
    </div>
  );
}
