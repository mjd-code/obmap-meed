---
title: "ADR-0033: Workspace Settings Taxonomy, Zone Contracts & Hierarchical Publishing"
status: partial
updated: 2026-11-24
summary: Struktur kanonik Workspace Settings (Setup 1 · Personal 8 · Vault 8), Opt-In Workspace Setup, Chrome Zone Contract, & Hierarchical Folder Publishing (5D-5E).
---

# ADR-0033: `Workspace Settings`, Zone Contracts & Publishing

- **Status:** Accepted / In Progress (`5D`–`5E`, `v0.5.6`–`v0.5.7`)
- **Tanggal:** 2026-11-24

### Konteks Masalah
Pada `v0.5.4`: (1) kontrol *in-place* terpisah dari Settings dengan label ambigu (`"Customize this surface"`, `"This Vault"`, plus tabrakan `"Studio"`, `"Mode"`, `"Draft"`, `"Profile"`); (2) `vault_versions` & sidebar `VcsSidebarPanel` terputus dari Drawer; (3) publikasi hanya mendukung catatan datar tanpa folder; dan (4) hanya Scope B yang punya editor JSON portabel.

### Keputusan yang Diambil
1. **`Workspace Settings` (`Setup 1 · Personal 8 · Vault 8`):** Memperbarui penamaan `ADR-0028` (`Settings Hub`, `Essentials/Advanced`, `This Vault`) tanpa duplikasi nav list:
   - **`Setup` (`1`):** `workspace_setup` (`/settings/setup` + opt-in `FirstVaultSetupFlow`, `Quick Setup` / `Full Setup` + *4-Surface Live Preview*).
   - **`Personal` (`8`, Scope A):** `personal_profile`, `personal_security`, `personal_sessions`, `personal_appearance`, `personal_reading_editor`, `personal_layout`, `personal_keyboard`, `personal_advanced` (`sidra-preferences.v4.json`, *Visual Form*/*Raw JSON* + Safe Personal Reset).
   - **`Vault` (`8`, Scope B/D):** `vault_overview` + `<VaultPortfolioGrid />`, `vault_mode_templates`, `vault_canvas_views`, `vault_sharing`, `vault_members`, `vault_versions`, `vault_import_export`, `vault_advanced` (`.sidra/config.json` v4 + *Extension Safe Mode* + Safe Vault Reset).
   - `LEGACY_SUBSETTING_ALIASES` & `LEGACY_ANCHOR_ALIASES` menjaga 100% kompatibilitas rute/anchor lama.
2. **Aturan Anti-Ambiguitas (`ADR-0023`):** `Studio` eksklusif untuk `Workspace Mode: Studio`; `Draft` eksklusif untuk `notes.status = 'draft'`; `Document View` (`Read|Edit|Source`); `Color Scheme` (`Light|Dark|System`); `Interface Profile` selalu eksplisit; versioning memakai `Auto-Save`, `Checkpoint`, `Published Release`, `Change Proposal` (`KMR`), & `Backup`.
3. **Zone Contract & Share/Versions:** Mengunci 5 zona `/editor` (`TopBar Layout`, `Files | Versions`, Right Sidebar `Workspace Settings` tanpa Vault Footer, Header `Aa · Reading & Writing` + `Share`, StatusBar single Word Count); Drawer `Share & Versions` (`Publish · People & Links · History` + interactive `CollabDiffViewer`).
4. **Hierarchical Folder Publishing (`5E`):** Migrasi `public.notes` (`local_node_id`, `node_type`, `parent_note_id`, `depth`), `published_works.work_scope`, RPC `set_note_subtree_status`, `VaultPublishService`, *Preview as Public*, *Unpublished Changes*, & *Privacy Safety Gate* (anti-bocor `visibility: private`).

### Konsekuensi & Verifikasi
- Diverifikasi di `5D` (`v0.5.6`) & `5E` (`v0.5.7`) via `settings-hub.md`, `workspace-chrome.md`, `sidra-config.md`, `share-access-versions.md`, & Playwright E2E.
