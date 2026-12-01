---
title: Plugin Quickstart, Domain APIs & Core Absorption (@sidra/sdk)
status: done
updated: 2026-11-22
summary: Panduan membuat ekstensi @sidra/sdk v1 dengan manifest.json Zod/SPDX, 11 Domain API Facades (app.*), Auto-Disposal, 3-Tier Runtime, dan alur Core Absorption.
---

# Plugin Quickstart (`@sidra/sdk` v1)

Ekstensi Sidra diletakkan di **`.sidra/plugins/<plugin-id>/`** (`manifest.json` + `main.js` + opsional `styles.css`), divalidasi oleh skema Zod, serta diaktifkan melalui blok `extensions` dalam **`.sidra/config.json`**.

### Contoh `manifest.json` Standar Enterprise

```json
{
  "id": "org.example.citation-helper",
  "name": "Citation Helper",
  "version": "1.0.0",
  "kind": "plugin",
  "sdkVersion": "^1.0.0",
  "trustTier": "sandboxed",
  "license": "MIT",
  "author": "Example Lab",
  "permissions": ["ui:only", "metadata:read", "vault:read"],
  "contributes": {
    "commands": [{ "id": "cite.export-bibtex", "title": "Export BibTeX", "defaultHotkey": "Mod-Shift-B" }],
    "ribbon": [{ "id": "cite-ribbon", "icon": "quote", "tooltip": "Citation Helper", "defaultSide": "left" }],
    "sidebarDocks": [{ "id": "cite-dock", "title": "Citations", "defaultSide": "right" }],
    "settings": [{ "id": "cite-settings", "title": "Citation Format" }]
  },
  "attribution": {
    "repository": "https://example.org/sidra-citation-helper",
    "adoptedFrom": null
  }
}
```

### 11 Stable Domain API Facades (`app.<domain>`) — Fase 0C

Seluruh interaksi ekstensi berlangsung melalui objek `app` dari `@sidra/sdk` (lihat [ADR-0022](../3-architecture/decisions/0022-domain-api-facades-3-tier-runtime-and-core-absorption.md)):

| Facade | Kemampuan Utama | Izin Minimum |
| :--- | :--- | :--- |
| `app.vault` | Read/write/create/delete note `.md` & aset `.sidra/` secara aman | `vault:read` / `vault:write` |
| `app.workspace` | `registerView`, `registerSidebarDock`, `addRibbonIcon`, `addStatusBarItem`, `addPaneAction`, `addTopBarWidget`, `openLeaf` | `ui:only` |
| `app.appearance` | `registerTheme`, `registerFont`, `registerSnippet`, `getTokens`, `onThemeChange` | `ui:only` |
| `app.editor` | CM6 `ViewPlugin` (Tier 2), `registerSlashCommand`, `registerMarkdownPostProcessor`, cursor API | `ui:only` / `vault:write` |
| `app.graph` | `registerLayoutSolver` (wajib deterministik, Invariant #2), `registerThemeDecorator`, read projection | `graph:read` |
| `app.metadata` | Read frontmatter, wikilinks, backlinks, tags, dan `registerSchemaProvider` | `metadata:read` |
| `app.commands` | `registerCommand` (plus `defaultHotkey` & Command Palette) | `ui:only` |
| `app.settings` | `registerSection` (masuk otomatis ke Dual Navigator `<SettingsHub />`), `getPluginConfig`/`setPluginConfig` | `ui:only` |
| `app.events` | Typed event bus (`vault:file-open`, `layout:change`, `theme:change`, `font:ready`) | `ui:only` |
| `app.vcs` | Read snapshot history, visual diff metadata, dan status KMR | `vault:read` |
| `app.storage` | Penyimpanan KV terisolasi per plugin + vault (target Fase 1B: `SidraAssetsDB` `plugin_kv`, bukan `.sidra/config.json` v4) | `ui:only` |

> **Catatan Konsolidasi Fase 1 (`v0.2.0`):** `pluginRegistry.ts` legacy dipensiunkan seluruhnya ke `ExtensionHost` (`src/sdk/`), dan seluruh First-Party Core Plugins (`src/sdk/corePlugins.ts`) wajib berinteraksi murni lewat `app.*` tanpa impor store internal seperti `useUIStore`.

### Lifecycle Auto-Disposal, Safe Mode & Core Absorption

1. **Auto-Disposal (`Plugin` / `Component`):** Gunakan `this.register(...)`, `this.registerEvent(...)`, dan `this.addCommand(...)` agar seluruh listener, dock panel, ikon ribbon, status widget, serta CSS otomatis dibersihkan saat plugin di-disable atau user berpindah vault.
2. **Safe Mode & Crash Quarantine:** Jika terjadi error startup berulang, `ExtensionHost` mengarantina plugin yang bermasalah tanpa menjatuhkan `/editor`. User juga dapat menyalakan **Safe Mode** 1-klik untuk menonaktifkan seluruh plugin non-inti.
3. **Core Absorption Checklist (Adopsi ke Internal):** Plugin yang ingin siap diadopsi menjadi First-Party Core Plugin wajib: (a) memakai lisensi SPDX permisif (`MIT`/`Apache-2.0`) dan mengisi `attribution`, (b) tidak mengakses DOM root atau API di luar `app.*`, (c) mendeklarasikan `contributes` secara statis di `manifest.json`, dan (d) menyertakan test kontrak berbasis `@sidra/sdk`.

### Tier 1 Sandboxed Runtime, Custom Hotkeys & Template Plugin (Fase 0C)

1. **Tier 1 Worker RPC (`src/sdk/sandbox/WorkerRpcBroker.ts` & `Tier1SandboxLoader.ts`):** Plugin komunitas dengan `trustTier: "sandboxed"` dijalankan terisolasi lewat Web Worker RPC dengan enforcement izin (`permissions`), timeout eksekusi, serta deklarasi slot UI melalui `DeclarativeUiRenderer` (`--sidra-*` tokens native) maupun CSP `<iframe sandbox="allow-scripts">` (`SandboxedIframeHost.tsx`) dengan sinkronisasi tema live.
2. **Custom Hotkeys Engine (`src/sdk/HotkeysEngine.ts` & `SettingsHotkeysPanel.tsx`):** Menormalkan kombinasi tombol (`Mod-Shift-B`, dll.), mengikat perintah ke `CommandRegistry`, mendeteksi konflik keybinding, dan menyimpan override di `.sidra/config.json` (`shortcuts`).
3. **Referensi Template Community Plugin (`src/sdk/templates/communityWordStatsPlugin.ts`):** Contoh lengkap plugin Tier 1 berlisensi `MIT` (manifest Zod, status bar / declarative widget, command + default hotkey, dan auto-cleanup).
