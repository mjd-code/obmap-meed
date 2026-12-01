---
title: Panduan Tema, Token 3-Tier --sidra-*, Font Engine & CSS Snippets
status: done
updated: 2026-11-22
summary: Panduan arsitektur token 3-tier --sidra-*, paket tema .sidra/themes/, Universal Font Engine (.sidra/fonts/), multi-snippet sanitizer, dan WCAG matrix.
---

# Theme, Token `--sidra-*` & Font Authoring Guide

Mesin penampilan Sidra ([ADR-0020](../3-architecture/decisions/0020-sidra-design-tokens-font-engine-and-theme-studio.md) dan [`sdk-and-themes.md`](../2-specs/sdk-and-themes.md)) menyinkronkan **UI DOM Tailwind, Workspace Chrome, CodeMirror 6, Markdown Reader, dan Kanvas Graf Canvas2D** dari satu sumber kebenaran token **3-tier `--sidra-*`** dan utilitas **`sidra-text-*`**.

> **Catatan Scope Konfigurasi (`ADR-0026`, Fase 1B `v0.1.9`):** Preferensi tema, font aksesibilitas, dan snippet pribadi merupakan **User & Device Preferences (Scope A)** sehingga tidak tertimpa saat mem-fork vault orang lain. Paket `.sidra/themes/` dan `.sidra/snippets/` tetap dapat diekspor/impor secara portabel antar perangkat pemilik.

### 1. Arsitektur Token 3-Tier (`--sidra-*`)

| Tier | Kelompok Token Utama | Contoh Token Kanonik |
| :---: | :--- | :--- |
| **Tier 1** | Core Palette, Text, Border & Semantic State | `--sidra-bg-base`, `--sidra-bg-surface`, `--sidra-text-primary`, `--sidra-primary`, `--sidra-accent`, `--sidra-success`, `--sidra-warning`, `--sidra-danger`, `--sidra-info` |
| **Tier 2** | Granular Shell Chrome, Editor & Graph Canvas | `--sidra-topbar-bg`, `--sidra-ribbon-bg`, `--sidra-sidebar-bg`, `--sidra-tabbar-bg`, `--sidra-tab-active-bg`, `--sidra-statusbar-bg`, `--sidra-editor-bg`, `--sidra-editor-gutter`, `--sidra-graph-canvas-bg`, `--sidra-graph-node-file`, `--sidra-graph-node-folder`, `--sidra-graph-edge` |
| **Tier 3** | Typography, Density, Radius & Motion | `--sidra-font-ui`, `--sidra-font-prose`, `--sidra-font-heading`, `--sidra-font-mono`, `--sidra-font-graph`, `--sidra-ui-scale`, `--sidra-prose-size`, `--sidra-density`, `--sidra-radius-md`, `--sidra-glass-blur` |

### 2. Paket Tema Kustom (`.sidra/themes/<id>/`)

- **Enam Preset Resmi:** `sidra-midnight` (default), `obsidian-oled`, `daylight-paper`, `warm-sepia`, `nord-scholar`, dan `high-contrast-aaa`.
- **Custom Theme Preset Studio:** Buat, duplikasi, sunting live, serta ekspor/impor `.sidra-theme.json` (`theme.json` + opsional `theme.css`).
- **Aksesibilitas WCAG & Colorblind:** *Contrast Matrix Checker* real-time (AA `>= 4.5:1`, AAA `>= 7:1`), **1-Click Auto-Fix Contrast**, serta simulasi *protanopia* / *deuteranopia* / *tritanopia*.

### 3. Universal Font Engine (`.sidra/fonts/`)

1. **Core Offline Fonts:** `Inter`, `Plus Jakarta Sans`, `Newsreader`, `Source Serif 4`, `JetBrains Mono`, `Fira Code`, dan `OpenDyslexic` dibundel lokal `.woff2` (tanpa CDN wajib).
2. **Impor Font Lokal:** Format `.woff2` (prioritas), `.ttf`, dan `.otf` (`<= 5 MB`) divalidasi *magic bytes* biner, disimpan content-addressed (SHA-256) di `.sidra/fonts/` & `SidraAssetsDB`, lalu didaftarkan ke `document.fonts` via `FontFace` API.
3. **5 Slot & Invalidation Bus:** Slot terpisah untuk `ui`, `prose`, `heading`, `mono`, dan `graph`. Setelah `document.fonts.ready`, CodeMirror 6 memanggil `view.requestMeasure()` dan Canvas2D memanggil `graphRef.current?.refresh?.()`.

### 4. Multi-Snippet CSS & Tokenizer Sanitizer (`.sidra/snippets/*.css`)

- Setiap berkas `.css` dapat dinyalakan/dimatikan individual dan diatur urutannya di Settings Hub.
- Parser tokenizer ringan mengizinkan selector ter-scope `.sidra-themed-root`, `:root`, `@media`, `@container`, dan `@supports`, serta menolak keras `@import`, `url(...)` eksternal, `javascript:`, `expression(...)`, dan `behavior:`.
