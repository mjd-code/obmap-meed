---
title: 4-Scope Config Separation & Central Vault Manifest (.sidra/config.json v4)
status: done
updated: 2026-11-24
summary: Pemisahan 4 Scope Konfigurasi (UserPrefs Scope A <-> Vault Manifest v4 Scope B <-> Scope C <-> RLS), simetri PortableJsonConfigEditor & scoped reset aman (5D).
domain: settings
phases: ["0C", "1B", "5D"]
code:
  - src/domains/settings/shared/api/UnifiedConfigEngine.ts
  - src/domains/settings/shared/api/UserPreferencesPersistence.ts
  - src/domains/settings/shared/api/VaultConfigFile.ts
  - src/domains/settings/shared/stores/useUserPreferencesStore.ts
  - src/domains/settings/shared/stores/useSidraConfigStore.ts
  - src/domains/settings/shared/utils/config.types.ts
  - src/domains/settings/shared/utils/sidraConfigV4.schema.ts
  - src/domains/settings/shared/utils/sidraConfigV3.schema.ts
  - src/domains/settings/shared/utils/configMigratorV3ToV4.ts
  - src/domains/settings/shared/utils/configSchemaValidator.ts
  - src/domains/settings/components/SettingsCentralConfigSection.tsx
  - src/domains/vault/shared/api/SidraAssetsDB.ts
  - src/domains/vault/shared/api/SidraBundleService.ts
  - src/domains/workspace/shared/api/WorkspaceStateService.ts
tests:
  - src/domains/settings/__tests__/SixLayerConfigAndTheme.test.ts
  - src/domains/settings/__tests__/Wave1ConfigAndShell.test.tsx
  - src/domains/settings/__tests__/WaveAUnifiedConfigAndBundle.test.ts
  - src/domains/settings/__tests__/LiveEnginesAndIdealVaultsV011.test.tsx
  - src/domains/settings/__tests__/SettingsInformationArchitecture.test.tsx
  - src/domains/community/__tests__/Wave4ExploreAndScholarProfile.test.tsx
decisions:
  - "0011"
  - "0017"
  - "0019"
  - "0026"
  - "0030"
  - "0031"
  - "0033"
---

# 4-Scope Config Separation & Vault Manifest `.sidra/config.json` v4

Satu mesin config (`UnifiedConfigEngine` + `useUserPreferencesStore`) memisahkan **4 Scope** ([ADR-0026](../3-architecture/decisions/0026-four-scope-config-separation-and-manifest-v4.md)):
- **Scope A (User Prefs):** Tema, `--sidra-*`, font, a11y, hotkeys, `chrome`, `locale`, `settingsTier`, `interfaceProfile` (di `SidraConfigDB` + `user_settings`, tak ikut Fork).
- **Scope B (`.sidra/config.json` v4 Zod strict):** `meta`, `mode`, `canvas_defaults`, `views_defaults`, `schema`, `study_rules`, `recommended_extensions[]`.
- **Scope C (Volatile):** `.sidra/workspace-state.json`, `.sidra/mindmap-layout.json`, `SidraAssetsDB` (`plugin_kv`, `derived_media_index`, `spaced_repetition_state`).
- **Scope D (Server RLS):** `visibility`, `vault_members`, `published_works`, `share_links`.

### Acceptance Criteria

1. `AC-1`: Hanya ada **1 mesin config aktif** (`UnifiedConfigEngine` + `UserPreferencesStore`); `ConfigService` legacy & simbol `V2` dihapus.
2. `AC-2`: Migrator *lossless* v3 → v4 memindahkan `appearance`/`chrome`/`hotkeys` ke `UserPreferencesStore` dan `plugin_configs` ke `SidraAssetsDB` (`plugin_kv`).
3. `AC-3`: *Fork* selalu membuat Vault baru dengan `.sidra/config.json` v4 sumber dan **nol mutasi** `UserPreferencesStore`.
4. `AC-4`: Lapis `org_policy` terkunci memblokir override non-admin; validator JSON melaporkan nomor baris & pesan error Zod.
5. `AC-5`: Paritas bundel `.sidra/` identik pada FS API, `SidraAssetsDB`, dan ZIP.
6. `AC-6`: **Simetri Dual-Scope Portable Config (`5D`, `ADR-0033`):** `personal_advanced` (`sidra-preferences.v4.json`) sejajar `vault_advanced` (`.sidra/config.json` v4) via `<PortableJsonConfigEditor />` (`Visual Form` / `Raw JSON`, Diff Preview) dengan *Safe Scoped Reset* terpisah (reset Personal tidak me-reset Vault, & sebaliknya).

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menyimpan tema/font/locale/hotkeys pribadi di `.sidra/config.json` v4, menimpanya saat Fork, atau menulis `app.storage` KV ke `.sidra/config.json`.

### Code Anchors
- `src/domains/settings/shared/{api/UnifiedConfigEngine,stores/useUserPreferencesStore,stores/useSidraConfigStore,utils/sidraConfigV4.schema,utils/configMigratorV3ToV4}.ts` — Engine 6-lapis, Scope A/B, & migrator v3→v4.
- `src/domains/vault/shared/api/{SidraAssetsDB,SidraBundleService}.ts` — Paritas FS/IDB/ZIP & `plugin_kv` Scope C.
