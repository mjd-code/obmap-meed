---
title: Blueprint Fondasi Platform Pra-v0.1.0 (Stability · Portability · Extendability)
status: done
updated: 2026-11-21
summary: Rencana arsitektur 5-wave pra-v0.1.0 tanpa kompromi legacy untuk menyatukan config, font/tema --sidra-*, workspace chrome composable, dan @sidra/sdk v1.
---

# Blueprint Fondasi Platform Pra-`v0.1.0`

Sebelum memasuki milestone `v0.1.0`, Sidra membangun fondasi enterprise yang setara — dan dari sisi isolasi keamanan Web/Cloud lebih unggul — dibanding ekosistem Obsidian. Karena aplikasi belum dirilis ke publik, seluruh perubahan dijalankan sebagai **clean-cut architecture** tanpa kompromi kompatibilitas lama (sebagaimana ditetapkan dalam [ADR-0019](decisions/0019-unified-sidra-bundle-and-config-schema-v3.md), [ADR-0020](decisions/0020-sidra-design-tokens-font-engine-and-theme-studio.md), [ADR-0021](decisions/0021-composable-workspace-chrome-and-ui-registries.md), dan [ADR-0022](decisions/0022-domain-api-facades-3-tier-runtime-and-core-absorption.md)).

## 1. Ringkasan 5 Keputusan Arsitektur Inti

1. **Bundel Portabel `.sidra/` & Unified Config Engine ([ADR-0019](decisions/0019-unified-sidra-bundle-and-config-schema-v3.md)):**
   Satu konfigurasi deklaratif `.sidra/config.json` (Schema v3 berbasis Zod) + subfolder aset `.sidra/{fonts,themes,snippets,plugins}/` + state volatil `.sidra/workspace-state.json` & `.sidra/mindmap-layout.json`. Split-brain antar store (`useThemeStore`, `useSidraConfigStore`, `useEditorSettingsStore`, `.vault-config.json`) dihapus total menjadi 1 pipeline 6-lapis.
2. **Clean-Cut `--sidra-*` Tokens, Universal Font Engine & Theme Studio ([ADR-0020](decisions/0020-sidra-design-tokens-font-engine-and-theme-studio.md)):**
   Standarisasi token desain 3-tier `--sidra-*` dan kelas `sidra-text-*`; bundel font inti offline `.woff2` (termasuk `OpenDyslexic`) + impor font lokal (`.woff2/.ttf/.otf`) via `FontFace` API dengan sinkronisasi CM6 & Canvas2D; Theme Studio + WCAG Contrast Matrix + Colorblind Preview; serta CSS Tokenizer Sanitizer multi-snippet.
3. **Composable Workspace Chrome ([ADR-0021](decisions/0021-composable-workspace-chrome-and-ui-registries.md)):**
   Shell `/editor` digerakkan oleh 6 UI Registry dinamis (`ViewRegistry`, `SidebarDockRegistry`, `RibbonRegistry`, `TopBarRegistry`, `PaneChromeRegistry`, `StatusBarRegistry`) untuk memodifikasi TopBar, Ribbon, Multi-Tab Left/Right Docks, Middlebar/Stacked Tabs, dan StatusBar secara terpisah di desktop dan mobile.
4. **`@sidra/sdk` v1 & Runtime 3-Tier ([ADR-0022](decisions/0022-domain-api-facades-3-tier-runtime-and-core-absorption.md)):**
   Ekstensi berinteraksi hanya lewat Domain API Facades (`app.<domain>`) dalam 3 tier isolasi (Tier 0 Declarative, Tier 1 Sandboxed Worker + Declarative UI / CSP Iframe, Tier 2 Trusted In-Process), dilindungi Auto-Disposal, Safe Mode 1-klik, dan Crash Quarantine.
5. **Core Absorption & Dogfooding ([ADR-0022](decisions/0022-domain-api-facades-3-tier-runtime-and-core-absorption.md)):**
   Fitur modular bawaan Sidra dijalankan sebagai First-Party Core Plugins di atas `@sidra/sdk` yang sama, dengan jalur promosi `Local Sideload -> Community Directory -> Sidra Verified -> Core Adopted`.

## 2. Arsitektur Platform 4-Lapis

```mermaid
flowchart TB
    subgraph EXT["Lapis 1 · Ekosistem Ekstensi (Community · Verified · First-Party Core)"]
        T0["Tier 0 Declarative (Zero-JS)<br/>Themes · Font Packs · CSS Snippets · Presets · Schemas"]
        T1["Tier 1 Sandboxed Community JS<br/>Web Worker RPC + Declarative UI Schema / CSP Iframe"]
        T2["Tier 2 Trusted Native<br/>First-Party Core · Verified Audited · Local Dev Sideload"]
    end

    subgraph HOST["Lapis 2 · Extension Host & Capability Broker (@sidra/sdk v1)"]
        BROK["Manifest Validator (Zod) · Permission Enforcer · Auto-Disposable<br/>Safe Mode · Error Boundary · Crash Quarantine"]
    end

    subgraph API["Lapis 3 · Stable Public Domain API Facades (app.&lt;domain&gt;)"]
        D1["app.vault · app.metadata · app.vcs · app.storage"]
        D2["app.workspace (6 UI Registries) · app.appearance (Tokens, Fonts, Themes)"]
        D3["app.editor (CM6) · app.graph (Canvas2D) · app.commands · app.settings · app.events"]
    end

    subgraph CORE["Lapis 4 · Unified Config Engine & Portable .sidra/ Bundle"]
        CFG["6-Layer Cascade (System -> Org -> Vault -> User -> Leaf -> Session)"]
        FS[".sidra/ Bundle: config.json · workspace-state.json · mindmap-layout.json<br/>fonts/ · themes/ · snippets/ · plugins/ (FS API <-> SidraAssetsDB <-> ZIP)"]
    end

    EXT --> HOST --> API --> CORE
```

## 3. Spesifikasi Struktur Portabel `.sidra/` & Paritas Storage

| Path dalam `.sidra/` | Format & Isi | Sinkronisasi & Kebijakan |
| :--- | :--- | :--- |
| `.sidra/config.json` | Konfigurasi deklaratif terpusat Schema v3 (Zod) | Disimpan di FS Access, IndexedDB, Cloud, serta di-fork pada `Template` |
| `.sidra/workspace-state.json` | State UI volatil (tab terbuka, dock aktif, lebar sidebar) | Lokal per perangkat (`FS API` / `IndexedDB`) agar diff Git/VCS bersih |
| `.sidra/mindmap-layout.json` | Koordinat spasial & boundary kanvas graf | Tersinkronisasi dengan vault sesuai [graph-engine.md](../2-specs/graph-engine.md) |
| `.sidra/fonts/` | Font lokal content-addressed (SHA-256 `.woff2`/`.ttf`/`.otf`) | `<= 5 MB`/file, magic-bytes valid; sync privat opt-in via `createSignedUrl` |
| `.sidra/themes/<id>/` | Paket tema (`theme.json` + opsional `theme.css`) | Portabel di FS API, `SidraAssetsDB`, dan ZIP export/import |
| `.sidra/snippets/<name>.css` | Potongan CSS individual dengan status toggle & prioritas | Disanitasi parser tokenizer CSS sebelum injeksi ke `.sidra-themed-root` |
| `.sidra/plugins/<id>/` | `manifest.json` + `main.js` + opsional `styles.css` | Divalidasi Zod + Permission Broker saat aktivasi |

## 4. Rencana Eksekusi 5 Wave Pra-`v0.1.0`

| Wave | Target Versi | Fokus Utama | Spec Terkait | Verifikasi Wajib |
| :---: | :---: | :--- | :--- | :--- |
| **Wave A** | `v0.0.10` | **Unified Config Engine & `.sidra/` Portability** | [`sidra-config.md`](../2-specs/sidra-config.md) | `npm run verify` + tes paritas FS/IDB/ZIP & Zod v3 |
| **Wave B** | `v0.0.11` | **Appearance v2: `--sidra-*`, Font Engine, Theme Studio, Multi-Snippets** | [`sdk-and-themes.md`](../2-specs/sdk-and-themes.md), [`settings-hub.md`](../2-specs/settings-hub.md) | `npm run verify` + tes WCAG, FontFace, tokenizer + browser |
| **Wave C** | `v0.0.12` | **Composable Workspace Chrome & 6 UI Registries** | [`workspace-chrome.md`](../2-specs/workspace-chrome.md), [`settings-hub.md`](../2-specs/settings-hub.md) | `npm run verify` + tes dock/ribbon/tab/statusbar + browser |
| **Wave D** | `v0.0.13` | **`@sidra/sdk` v1, Domain Facades (`app.*`), Host & Core Dogfooding** | [`sdk-and-themes.md`](../2-specs/sdk-and-themes.md) | `npm run verify` + tes permission, disposal, safe mode |
| **Wave E** | `v0.0.14` → **`v0.1.0`** | **Tier 1 Worker/Iframe Sandbox, Hotkeys & Template Plugin** | [`sdk-and-themes.md`](../2-specs/sdk-and-themes.md) | `npm run verify` + audit keamanan + siap cut `v0.1.0` |

### Rincian Implementasi per Wave

- **Wave A (`v0.0.10`, branch `feat/wave-a-unified-config-bundle`):**
  1. Bangun `UnifiedConfigEngine` & Schema v3 (Zod) pada `src/domains/settings/` sebagai satu-satunya mesin 6-lapis.
  2. Hapus split-brain `localStorage('app-theme')`, `localStorage('editor-settings')`, `.vault-config.json`, dan store ganda; arahkan seluruh domain membaca/menulis lewat engine terpusat.
  3. Implementasikan `SidraAssetsDB` (IndexedDB virtual) serta sinkronisasi 1:1 bundel `.sidra/` pada driver FS Access API (`src/domains/vault/`) dan `ImportExportService`.
- **Wave B (`v0.0.11`, branch `feat/wave-b-appearance-v2`):**
  1. Ganti seluruh token CSS legacy & kelas utilitas lama secara bersih ke **3-Tier `--sidra-*`** (`sidra-text-*`) di `index.css`, `tailwind.config.ts`, `useThemeStore.ts` terintegrasi, `theme.ts` Canvas2D, serta seluruh komponen `src/`.
  2. Bundel font inti offline `.woff2` (termasuk `OpenDyslexic`), bangun `FontImporter` + `FontFace` manager (`.sidra/fonts/` & `SidraAssetsDB`), serta pasang event bus invalidasi ke CodeMirror 6 `view.requestMeasure()` dan `graphRef.current?.refresh?.()`.
  3. Bangun **Theme Studio** di `<SettingsHub />` (3-tier color editor, Custom Theme Presets CRUD, `.sidra-theme.json` import/export, WCAG Contrast Matrix Checker + 1-Click Auto-Fix, Colorblind Preview) dan **CSS Tokenizer Sanitizer** multi-snippet (`.sidra/snippets/*.css`).
- **Wave C (`v0.0.12`, branch `feat/wave-c-composable-chrome`):**
  1. Implementasikan 6 registry UI di `src/domains/workspace/` (`ViewRegistry`, `SidebarDockRegistry`, `RibbonRegistry`, `TopBarRegistry`, `PaneChromeRegistry`, `StatusBarRegistry`).
  2. Refaktor `WorkspaceOrchestrator`, `WorkspaceGlobalHeader`, `WorkspaceIconRibbon`, `WorkspaceSidebarPanel`, `WorkspaceRightSidebar`, `WorkspaceGroup`, dan `WorkspaceStatusBar` menjadi komponen deklaratif yang digerakkan oleh `appearance.chrome.{desktop,mobile}` dan `.sidra/workspace-state.json`.
  3. Tambahkan UI **Chrome Layout Customizer** pada `<SettingsHub />` (drag-reorder ribbon, pindah dock panel Left ↔ Right, tab style `stacked` Sliding Panes, toggle/reorder widget status bar).
- **Wave D (`v0.0.13`, branch `feat/wave-d-sidra-sdk-core`):**
  1. Bangun paket kontrak `src/sdk/` (`@sidra/sdk` v1) berisi typed Domain API Facades (`app.vault`, `app.workspace`, `app.editor`, `app.graph`, `app.metadata`, `app.appearance`, `app.commands`, `app.settings`, `app.events`, `app.vcs`, `app.storage`) beserta abstraksi lifecycle `Component`/`Disposable`.
  2. Bangun `ExtensionHost`, Zod `ManifestSchema`, `PermissionBroker`, Safe Mode boot flag, Error Boundary per surface, Crash Quarantine, Tier 0 Declarative Loader, serta Tier 2 Trusted Loader + Local Dev Sideload Mode.
  3. Migrasikan fitur modular awal (`backlinks`, `vcs`, `deep-explorer`, `mindmap-solver`, `outline`, `theme-studio`) menjadi **First-Party Core Plugins** dan tambahkan Extension Settings slot di `<SettingsHub />`.
- **Wave E (`v0.0.14` → siap `v0.1.0`, branch `feat/wave-e-tier1-sandbox-hotkeys`):**
  1. Implementasikan runtime **Tier 1 Sandboxed**: Web Worker RPC worker-to-host broker, Declarative Native UI Schema renderer (otomatis mewarisi token `--sidra-*`), serta host `<iframe sandbox="allow-scripts">` dengan jembatan tema live.
  2. Bangun **Custom Hotkeys Engine** yang terintegrasi ke `CommandRegistry` dan tersimpan di `.sidra/config.json`.
  3. Sediakan 1 contoh **Template Community Plugin** & dokumentasi developer final di [`../5-developers/plugin-quickstart.md`](../5-developers/plugin-quickstart.md), lalu jalankan audit penuh sebelum memulai `feat/stage-02-main-app` (`v0.1.0`).

## 5. Tata Kelola Adopsi & Akuisisi Ekstensi (`Core Absorption`)

| Tahap Promosi | Runtime Tier | Persyaratan Masuk | Mekanisme Adopsi ke Internal |
| :--- | :---: | :--- | :--- |
| **1. Local Sideload** | Tier 0 / 1 / 2 (Dev) | `manifest.json` valid + izin eksplisit | Dimuat dari `.sidra/plugins/` dengan badge Dev Mode |
| **2. Community Directory** | Tier 0 / 1 | Lisensi SPDX jelas + lolos static scanner izin | Terbit di `/explore` tanpa akses DOM root atau kredensial |
| **3. Sidra Verified** | Tier 1 / 2 (Signed) | Audit keamanan tim Sidra + test suite terverifikasi | Ditandai badge *Verified*, diperbolehkan memakai slot CM6/Canvas2D bila diaudit |
| **4. Core Adopted** | First-Party Core | Lisensi kompatibel / persetujuan akuisisi author + kolom `attribution` | Dipindah ke bundel `first-party` memakai kontrak `@sidra/sdk` yang sama tanpa rewrite |
