---
title: "ADR-0028: Progressive UX, English-First i18n (en/id), HelpHint & Unified Templates"
status: done
updated: 2026-11-23
summary: Menetapkan Progressive Settings Hub (Essentials vs Advanced), sistem HelpHint kontekstual, Unified 2-Level Templates, <65KB Sandbox, dan UI English-first dengan toggle EN/ID.
---

# ADR-0028: Progressive UX, English-First i18n, `<HelpHint />` & Unified Templates

- **Status:** Implemented (`v0.2.2`–`v0.4.0`: Templates Fase 2B, i18n & `<HelpHint />` Fase 3A, Settings Essentials Fase 3B, `< 65KB` Sandbox Fase 3C)
- **Tanggal:** 2026-11-22

### Konteks Masalah
Pemula langsung berhadapan dengan *cognitive cliff*: Settings Hub membentangkan 14 sub-setting / 43 `#symbol` sekaligus tanpa pemisahan dasar vs lanjutan; Landing tidak memiliki Live Sandbox; hanya 10 file memakai `TooltipContent`; 4 mekanisme template terpecah (termasuk 1.436 LOC seed hardcoded di main bundle); dan teks UI bercampur tidak konsisten antara Bahasa Indonesia dan Inggris.

### Keputusan yang Diambil
1. **English-First i18n (`en` Default + `id` Toggle):** Seluruh string UI wajib melalui kamus bertipe ketat (`src/global/i18n/{en,id}.ts`) dengan *missing key = compile error*. Preferensi bahasa tersimpan di `UserPreferencesStore` (Scope A) dan dapat diubah 1 klik di Header & Settings.
2. **Progressive Settings Hub (`Essentials` vs `Advanced`):**
   - **`Essentials` (Default, 5 panel):** `Account & Profile`, `Appearance & Reading`, `Editor & Templates`, `Vault Mode & Schema`, `Vaults, Share & Sync`.
   - **`Advanced` (Toggle):** `Theme Token Studio & CSS Snippets`, `Workspace Chrome Layout`, `Canvas Physics & Solvers`, `Hotkeys & Extensions (@sidra/sdk)`, `Vault Manifest (.sidra/config.json)`.
   - Setiap kontrol menampilkan badge scope (`Personal` vs `This Vault`) agar pengguna tahu dampak perubahan.
3. **Contextual Micro-Help (`<HelpHint />`):** Komponen aksesibel terpadu untuk menjelaskan istilah inti (*Workspace Mode*, *Canvas Layout*, *Group By*, *Conditioning Mode*, *Public Format*, *KMR*, *Safe Mode*).
4. **Unified 2-Level Templates & True `< 65KB` Onboarding:**
   - Level 1 Note Templates (`.sidra/templates/*.md` + `/template` + variabel `{{title}}`/`{{date}}`) dan Level 2 lazy-loaded Vault Starters per 4 Mode.
   - `Landing.tsx` menyediakan `< 65KB` Live Sandbox terisolasi + opsi *Start Local Vault (No Account)* + *Intent Onboarding* `< 90 detik`.

### Konsekuensi & Verifikasi
- Diverifikasi pada Fase 2B (`v0.2.2`) dan Fase 3 (`v0.3.1`–`v0.4.0`) via typecheck i18n, audit `<HelpHint />`, bundle check `< 65KB`, dan test onboarding `< 90s`.
- **Pembaruan Fase `5D` (`ADR-0033`):** Struktur navigasi & penamaan antarmuka `Settings Hub` (`Essentials 5 / Advanced 5`, kategori `"Account"`, `"This Vault"`) diperbarui pada `5D` (`v0.5.6`) menjadi **`Workspace Settings`** (`Setup 1: workspace_setup · Personal 8 · Vault 8`) tanpa memutus *legacy aliases*.
