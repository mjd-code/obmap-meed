---
title: Workspace Settings & Opt-In Workspace Setup (Setup 1 · Personal 8 · Vault 7)
status: done
updated: 2026-11-24
summary: Workspace Settings kanonik (Setup 1: workspace_setup · Personal 8 · Vault 7 dengan unified Share & Publish), Opt-In Workspace Setup (Quick + Full + 4-Surface Preview), simetri personal_advanced/vault_advanced, & modernisasi sub-settings UI/UX (5D).
domain: settings
phases: ["0B", "0D", "3B", "5D"]
code:
  - src/domains/settings/SettingsOrchestrator.tsx
  - src/domains/settings/components/SettingsHub.tsx
  - src/domains/settings/components/SettingsBreadcrumbBar.tsx
  - src/domains/settings/components/SettingsSectionCard.tsx
  - src/domains/settings/components/SettingsWorkspacePresetSection.tsx
  - src/domains/settings/components/SettingsCentralConfigSection.tsx
  - src/domains/settings/components/SettingsPersonalAdvancedSection.tsx
  - src/domains/settings/components/PortableJsonConfigEditor.tsx
  - src/domains/settings/components/PortableConfigPreviewPanels.tsx
  - src/domains/settings/components/SettingsPageHeader.tsx
  - src/domains/settings/components/WorkspaceSetupView.tsx
  - src/domains/settings/components/WorkspaceSetupQuickSteps.tsx
  - src/domains/settings/components/WorkspaceSetupFullForm.tsx
  - src/domains/settings/components/WorkspaceSetupLivePreview.tsx
  - src/domains/settings/components/FirstVaultSetupFlow.tsx
  - src/domains/settings/components/ActiveVaultHeroCard.tsx
  - src/domains/settings/components/SettingsStudyRulesCard.tsx
  - src/domains/settings/components/ShellWireframePreview.tsx
  - src/domains/settings/components/SettingsDeepExplorerConfigSection.tsx
  - src/domains/settings/components/SettingsAccountSessionsSection.tsx
  - src/domains/settings/components/SettingsVaultPublishSection.tsx
  - src/domains/settings/components/SettingsVaultSection.tsx
  - src/domains/settings/components/SettingsAppearanceSection.tsx
  - src/domains/settings/components/SettingsThemeStudioPanel.tsx
  - src/domains/settings/components/SettingsFontManagerPanel.tsx
  - src/domains/settings/components/SettingsWorkspaceChromePanel.tsx
  - src/domains/settings/components/SettingsExtensionHostPanel.tsx
  - src/domains/settings/components/SettingsHotkeysPanel.tsx
  - src/domains/settings/shared/hooks/useSettingsHubController.ts
  - src/domains/settings/shared/hooks/useWorkspaceSetupController.ts
  - src/domains/settings/shared/stores/useSettingsHubStore.ts
  - src/domains/settings/shared/stores/useUserPreferencesStore.ts
  - src/domains/settings/shared/utils/configPortabilityService.ts
  - src/domains/settings/shared/utils/interfaceProfilePresets.ts
  - src/domains/settings/shared/utils/settingsCatalogData.ts
  - src/domains/settings/shared/utils/settingsCatalog.ts
  - src/domains/vault/components/VaultPortfolioGrid.tsx
  - src/domains/workspace/components/WorkspaceSettingsNav.tsx
  - src/domains/workspace/components/WorkspaceSetupLeaf.tsx
  - src/domains/workspace/components/WorkspaceLayoutPopover.tsx
  - src/domains/workspace/shared/hooks/useWorkspaceLayoutPopoverController.ts
  - src/domains/editor/components/ReaderQuickPreferencesPopover.tsx
  - src/pages/SettingsPage.tsx
tests:
  - src/domains/settings/__tests__/WorkspaceSetupAndVaultPortfolio.test.tsx
  - src/domains/settings/__tests__/SettingsInformationArchitecture.test.tsx
  - src/domains/settings/__tests__/Wave3BProgressiveSettingsAndSurfaceCustomizer.test.tsx
  - src/domains/settings/__tests__/SettingsHubAndAppearance.test.tsx
  - src/domains/settings/__tests__/Wave1ConfigAndShell.test.tsx
  - src/domains/settings/__tests__/Wave2SettingsHubDualNav.test.tsx
  - src/domains/settings/__tests__/WaveBAppearanceV2.test.tsx
  - src/domains/workspace/__tests__/Stage02V010MainAppConsolidation.test.tsx
  - src/domains/workspace/__tests__/ChromeDeclutterAndOmnibar.test.tsx
decisions:
  - "0018"
  - "0020"
  - "0021"
  - "0028"
  - "0030"
  - "0033"
---

# `Workspace Settings` & Opt-In `Workspace Setup` (`Setup 1 · Personal 8 · Vault 7`)

Satu arsitektur **`Workspace Settings`** (`SettingsHub.tsx` adaptif di tab `/editor` maupun `/settings`) berisi **3 kategori kanonik (`Setup 1 · Personal 8 · Vault 7` = 16 item)** + Dual Navigator + Omnibar `Ctrl+K` ([ADR-0028](../3-architecture/decisions/0028-progressive-ux-english-first-i18n-helphint-and-templates.md), [ADR-0030](../3-architecture/decisions/0030-interface-profiles-compact-chrome-and-omnibar.md), [ADR-0033](../3-architecture/decisions/0033-settings-philosophy-zone-contracts-and-hierarchical-publishing.md)).

### Acceptance Criteria

1. `AC-1`: **`Workspace Settings` (`Setup 1 · Personal 8 · Vault 7`):** Kategori `Setup` (`workspace_setup`), `Personal` (`personal_profile`, `personal_security`, `personal_sessions`, `personal_appearance`, `personal_reading_editor`, `personal_layout`, `personal_keyboard`, `personal_advanced`), dan `Vault` (`vault_overview` + `VaultPortfolioGrid`, `vault_mode_templates`, `vault_canvas_views`, `vault_sharing` [unified `Share & Publish`: `Share & Access` + `Publish & Site`], `vault_versions` [termasuk `Page Auto-History & Attribution`], `vault_import_export`, `vault_advanced`), plus `LEGACY_SUBSETTING_ALIASES` (termasuk `vault_members -> vault_sharing`) & `LEGACY_ANCHOR_ALIASES`.
2. `AC-2`: **Opt-In `Workspace Setup` (`workspace_setup`):** Wawancara interaktif layar penuh (`FirstVaultSetupFlow` + tab `/settings/setup`) yang selalu dapat di-skip, mendukung `Quick Setup` (5 langkah pemula) & `Full Setup` (workbench Scope A ↔ B) dengan **4-Surface Sticky Live Preview** (*Document · Canvas · Shell Layout · JSON Diff*).
3. `AC-3`: **Simetri `personal_advanced` ↔ `vault_advanced`:** Kedua scope memakai `<PortableJsonConfigEditor />` (`Visual Form` / `Raw JSON` + Zod validator + Export/Import portabel + Safe Scoped Reset terpisah).
4. `AC-4`: Nol menu API Key palsu sebelum endpoint `Fase 6B` (`v0.7.0`).
5. `AC-5`: **Modernisasi Sub-Settings & Quick Controls:** `Workspace Settings ⊇ Quick Controls` (`Layout` & `Aa · Reading & Writing` menulis ke store yang sama), setiap seksi memakai `SettingsPageHeader` + `SettingsSectionCard`, dan `<HelpHint />` tersedia pada konsep teknis.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** memunculkan label lama `This Vault` / `Customize this surface` / `Setup Studio`, menggandakan list sidebar ke 24 tombol saat `Show Advanced`, atau membuat kontrol cepat memodifikasi store berbeda dari `Workspace Settings`.

### Code Anchors
- `src/domains/settings/{components/SettingsHub,shared/utils/interfaceProfilePresets,shared/stores/useUserPreferencesStore}` & `WorkspaceLayoutPopover.tsx` — Dual Navigator, preset Scope A, & customizer *in-place*.
- `src/domains/settings/shared/api/ApiKeyService.ts` — PAT dibekukan hingga Fase 6 (`v0.8.0`).
