---
title: "ADR-0026: 4-Scope Config Separation, Vault Manifest v4 & SDK Boundary Cleanup"
status: done
updated: 2026-11-22
summary: Memisahkan User Preferences dari Vault Manifest .sidra/config.json v4, memindahkan plugin KV ke SidraAssetsDB, memensiunkan ConfigService/pluginRegistry lama, dan mengamankan Fork.
---

# ADR-0026: 4-Scope Config Separation & Vault Manifest v4

- **Status:** Accepted / Implemented (Fase 1B–1C · `v0.1.9`–`v0.1.10`)
- **Tanggal:** 2026-11-22

### Konteks Masalah
`.sidra/config.json` v3 saat ini mencampur 4 scope berbeda: preferensi pribadi/perangkat (tema, font disleksia, hotkeys, chrome), kontrak struktural vault (mode, YAML schema), policy server, dan runtime KV plugin (`app.storage`). Akibatnya *Fork with Preset* menimpa tema pribadi user. Di kode, `ConfigService.ts` (516 LOC) dan `pluginRegistry.ts` (382 LOC) hidup berduaan dengan `UnifiedConfigEngine.ts` dan `ExtensionHost.ts`, sementara `ApiKeyService.ts` memakai prefix API key legacy untuk REST API yang belum eksis.

### Keputusan yang Diambil
1. **Pemisahan 4 Scope Konfigurasi:**
   - **Scope A (`UserPreferencesStore`):** Tema, token warna kustom, 5-slot font, aksesibilitas, hotkeys, `chrome.{desktop,mobile}`, `locale` (`en|id`), dan `settingsTier` (`essentials|advanced`). Global milik user/perangkat; **tidak pernah ikut ter-fork**.
   - **Scope B (Vault Manifest `.sidra/config.json` Schema v4):** Hanya kontrak vault portabel (`meta`, `mode`, `canvas_defaults`, `views_defaults`, `schema`, `study_rules`, `recommended_extensions`). Dilengkapi migrator otomatis lossless v3 -> v4.
   - **Scope C (Volatile & Runtime State):** `.sidra/workspace-state.json`, `.sidra/mindmap-layout.json`, dan `SidraAssetsDB` (`plugin_kv`) untuk `app.storage`.
   - **Scope D (Server-Authoritative Policy):** `visibility`, `vault_members`, `published_works`, `share_links` di Postgres + RLS.
2. **Fork Safety & Clean Consolidation:** Fork selalu membuat Vault baru dengan Vault Manifest v4 tanpa menyentuh `UserPreferencesStore`. Memensiunkan `ConfigService.ts`, simbol V2 (`AppCentralConfigJsonV2`), `pluginRegistry.ts`, serta membekukan `ApiKeyService` (prefix API key legacy) hingga External API Fase 6C (`v0.8.0`). `corePlugins.ts` wajib murni melalui `app.*` facade.

### Konsekuensi & Verifikasi
- Diverifikasi di Fase 1B–1C (`v0.1.9`–`v0.1.10`) lewat test migrasi v3->v4, test Fork isolation, dan test `ExtensionHost` core dogfooding.
