---
title: Portal Pengembang @sidra/sdk
status: partial
updated: 2026-11-22
summary: Pintu masuk developer ekosistem @sidra/sdk v1, pemisahan Internal Services vs SDK vs External API, Domain Facades (app.*), Runtime 3-Tier, & bundel .sidra/.
---

# Portal Pengembang `@sidra/sdk`

Sidra menyediakan platform ekstensi **`@sidra/sdk`** (`src/sdk/`) dan bundel portabel **`.sidra/`** agar pengembang dapat memperluas tema, font, snippet CSS, chrome UI, editor CodeMirror 6, solver graf Canvas2D, properti YAML, hingga panel dock tanpa menyentuh state internal aplikasi.

### Pemisahan Tegas 3 Lapisan "API" di Sidra

1. **Internal Domain Services (`src/domains/*/shared/api/`):** Layanan internal aplikasi (`VaultManager`, `UnifiedConfigEngine`, `CommunityDiscoveryService`). **Bukan** API publik dan dilarang diakses langsung oleh ekstensi.
2. **Extension SDK (`@sidra/sdk` v1 — `app.*`):** Satu-satunya kontrak stabil untuk plugin komunitas, *Verified Plugins*, dan *First-Party Core Plugins* (`src/sdk/facades.ts`, [ADR-0022](../3-architecture/decisions/0022-domain-api-facades-3-tier-runtime-and-core-absorption.md)).
3. **External HTTP / MCP API *(Scheduled Fase 6B · `v0.7.0`)*:** API eksternal via Supabase Edge Functions dengan Personal Access Token (`sidra_pat_...`). UI token lama dibekukan pada Fase 1C hingga endpoint resminya tersedia.

### Panduan Developer

- **[Master Roadmap & Peta Fase](../1-product/roadmap.md) / [Arsitektur Sistem](../3-architecture/overview.md):** Pemisahan 4-Scope Config v4, `Workspace Settings`, pensiun `pluginRegistry.ts` legacy, & pembersihan `corePlugins.ts`.
- **[SDK Plugin Quickstart & Domain APIs](plugin-quickstart.md):** Skema `manifest.json` Zod/SPDX, 11 Domain Facades (`app.*`), runtime 3-tier, Auto-Disposal, Extension Safe Mode, & checklist *Core Absorption*.
- **[Theme, Token `--sidra-*` & Font Guide](theme-guide.md):** Token 3-tier `--sidra-*`, Universal Font Engine (`.sidra/fonts/`), Theme Studio WCAG, & CSS Tokenizer Sanitizer multi-snippet.

### Arsitektur Keamanan 3-Tier & Batas Storage

1. **Tier 0 (Declarative · Zero-JS):** Tema, Font Pack, CSS Snippet, Preset/Template, YAML Schema, dan Icon Pack — aman hingga rute publik `/:username`.
2. **Tier 1 (Sandboxed Community JS):** Berjalan terisolasi dalam Web Worker RPC dengan UI via *Declarative Native UI* atau `<iframe sandbox="allow-scripts">` tersinkron token `--sidra-*`.
3. **Tier 2 (Trusted In-Process):** Khusus First-Party Core Plugins, Sidra Verified, dan Local Dev Sideload Mode untuk slot CM6 & Canvas2D.
4. **Storage Boundary (`ADR-0026`):** Mulai Fase 1B (`v0.1.9`), `app.storage` disimpan ke `SidraAssetsDB` (`plugin_kv`, Scope C) bukan ke Vault Manifest `.sidra/config.json` v4 agar diff konfigurasi vault tetap bersih.
