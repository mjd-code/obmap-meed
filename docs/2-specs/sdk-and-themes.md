---
title: "@sidra/sdk v1, Core Plugins Purity & Appearance Engine v2"
status: done
updated: 2026-11-24
summary: Ekstensibilitas @sidra/sdk v1 (11 Domain Facades, Extension Safe Mode di vault_advanced 5D, Verified SDK 6B), token 3-tier --sidra-*, Font Engine, & Color Tokens WCAG.
domain: settings
phases: ["0C", "1C", "1D", "5D", "6B"]
code:
  - src/global/config/brand.config.ts
  - src/global/utils/storageKeyMigrator.ts
  - src/domains/settings/shared/stores/useThemeStore.ts
  - src/domains/settings/shared/utils/themePresets.ts
  - src/domains/settings/shared/api/FontEngine.ts
  - src/domains/settings/shared/api/ThemeStudioService.ts
  - src/domains/settings/shared/utils/cssTokenizerSanitizer.ts
  - src/sdk/index.ts
  - src/sdk/manifest.schema.ts
  - src/sdk/types.ts
  - src/sdk/lifecycle.ts
  - src/sdk/registries.ts
  - src/sdk/facades.ts
  - src/sdk/ExtensionHost.ts
  - src/sdk/corePlugins.ts
  - src/sdk/HotkeysEngine.ts
  - src/sdk/sandbox/WorkerRpcBroker.ts
  - src/sdk/sandbox/DeclarativeUiRenderer.tsx
  - src/sdk/sandbox/SandboxedIframeHost.tsx
  - src/sdk/sandbox/Tier1SandboxLoader.ts
  - src/sdk/templates/communityWordStatsPlugin.ts
tests:
  - src/global/config/__tests__/brandAndStorageMigrator.test.ts
  - src/domains/settings/__tests__/SixLayerConfigAndTheme.test.ts
  - src/domains/settings/__tests__/WaveBAppearanceV2.test.tsx
  - src/domains/settings/__tests__/WaveDSidraSdkAndCorePlugins.test.tsx
  - src/domains/settings/__tests__/WaveETier1SandboxAndHotkeys.test.tsx
  - src/sdk/__tests__/SdkFacadesAndSandbox.test.ts
decisions:
  - "0012"
  - "0013"
  - "0020"
  - "0022"
  - "0026"
  - "0029"
  - "0033"
---

# `@sidra/sdk` v1 & Appearance Engine v2

**`@sidra/sdk`** (`src/sdk/`) dan **Appearance Engine v2** menyinkronkan DOM, CM6, Reader, Chrome, dan Canvas2D lewat token 3-tier `--sidra-*`, Font Engine offline, Theme Studio, serta 11 Domain Facades (`app.*`) di host tunggal `ExtensionHost` + 3-Tier Sandbox + Safe Mode.

### Acceptance Criteria

1. `AC-1`: Tema bawaan/kustom tervalidasi WCAG AA (`>= 4.5:1`), `high-contrast-aaa` memenuhi AAA (`>= 7:1`), & `--sidra-*` sinkron real-time ke DOM/CM6/Reader/Canvas2D.
2. `AC-2`: Font offline + `OpenDyslexic` tersedia tanpa CDN; font lokal memicu `view.requestMeasure()` & `graphRef.current?.refresh?.()`.
3. `AC-3`: CSS Tokenizer Sanitizer membatasi aturan ke `.sidra-themed-root` dan menolak `@import`, `url(...)` eksternal, & `javascript:`.
4. `AC-4`: Hanya ada **1 host tunggal (`ExtensionHost`)**; Core Plugins di `corePlugins.ts` berinteraksi eksklusif via `app.*` tanpa impor store internal.
5. `AC-5`: `app.storage` menyimpan KV di `SidraAssetsDB` (`plugin_kv`), bukan `.sidra/config.json` v4; `vault_advanced` memuat kontrol **Extension Safe Mode** (`5D`), Verified SDK Directory terbuka di `6B`, & `src/sdk/__tests__/` menguji facade & sandbox.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** mengimpor store Zustand/Supabase dari `corePlugins.ts`/plugin atau mengaktifkan dual plugin registry.

### Code Anchors
- `src/sdk/{facades,ExtensionHost,corePlugins,HotkeysEngine}.ts` & `src/sdk/sandbox/` — `@sidra/sdk` v1 & 3-tier sandbox.
- `src/domains/settings/shared/{stores/useThemeStore.ts,api/FontEngine.ts,api/ThemeStudioService.ts,utils/cssTokenizerSanitizer.ts}` — Appearance v2.
