---
title: Arsitektur Sistem & Peta Domain Sidra
status: partial
updated: 2026-11-22
summary: Tinjauan stack teknis, routing, peta 13 domain aktif, 4-Scope Config v4, Unified Canvas/Views, batas impor antar-domain, dan perbedaan Internal Services vs @sidra/sdk vs External API.
---

# Arsitektur Sistem Sidra

Sidra dibangun sebagai Single Page Application (*local-first*) di atas React 18, Vite 5, TypeScript 5, Tailwind CSS, Radix UI (shadcn), CodeMirror 6, `react-force-graph-2d`, Zustand, IndexedDB (`SidraConfigDB`, `SidraAssetsDB`), File System Access API, dan Supabase.

Pasca-Konstitusi v2 (`v0.1.7`), arsitektur disusun untuk menghilangkan *split-brain* konfigurasi, memisahkan 5 lapisan ontologi ([ADR-0023](decisions/0023-five-layer-orthogonal-taxonomy-and-lens-retirement.md)), menyatukan kanvas visual ([ADR-0025](decisions/0025-unified-canvas-and-explorer-views-architecture.md)), dan menetapkan kontrak **`Workspace Settings`** + Zone Placement ([ADR-0033](decisions/0033-settings-philosophy-zone-contracts-and-hierarchical-publishing.md)).

```mermaid
flowchart LR
    EXT["Ekstensi @sidra/sdk (Tier 0/1/2 + Core Plugins)"] --> FAC["Domain Facades (app.*) + 6 UI Registries"]
    SPA["Client SPA (React 18 + CM6 + 1 Unified Canvas2D + Explorer Views)"] --> DOMAINS["13 Folder Aktif src/domains/"]
    FAC --> DOMAINS
    DOMAINS --> MODES["WorkspaceModeContract (Freeform · Atlas · Studio · Study)"]
    MODES --> CFG["4-Scope Config: UserPrefs | Vault Manifest v4 | Volatile/PluginKV | Server RLS"]
    CFG --> LOCAL["Local Drivers (FS Access API + SidraConfigDB / SidraAssetsDB + ZIP)"]
    CFG --> BACKEND["Supabase (Auth + Postgres RLS + Private Storage)"]
```

### Tabel Routing (`src/App.tsx`)

| Rute | Handler | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `/` | `src/pages/Landing.tsx` | Publik | Landing page & target `< 65KB` Live Sandbox (`v0.4.0`) |
| `/auth` | `AuthView.tsx` | Publik | Login, registrasi, redeem invite `SIDRA-*` |
| `/install` | `src/pages/Install.tsx` | Publik | Panduan & instalasi PWA |
| `/explore` | `PublicReader` (`CommunityOrchestrator`) | Stage 2–3 | Direktori penemuan berdasarkan `Public Format` |
| `/settings/*` | `src/pages/SettingsPage.tsx` (`SettingsHub`) | Auth | Full-page **`Workspace Settings`** (`Setup 1 · Personal 8 · Vault 8`) & `/settings/setup` |
| `/admin` | `src/pages/Admin.tsx` | `superadmin` | Release Stage Gate, approval queue, audit |
| `/editor` | `src/pages/Index.tsx` (`WorkspaceOrchestrator`) | Auth + `approved` | Workbench multi-pane (Document, Canvas, Explorer Views) |
| `/profile` | `DashboardOrchestrator` | Auth + `approved` | Redirect ke `/@:username` atau Local Owner Hub |
| `/:username/*` & `/@:username/*` | `PublicReader` (`CommunityOrchestrator`) | Publik / Shared | Unified Profile Hub (`Works`, `Vaults`, `Network`, `My Learning`) & Reader |

### Peta 13 Domain Aktif (`src/domains/`) & Central Archive (`_archive/`)

| Domain | Orchestrator / Entry | Status & Tanggung Jawab |
| :--- | :--- | :--- |
| `admin` | `AdminOrchestrator.tsx` | Aktif — Release Stage, approval akun, telemetri, audit |
| `auth` | `AuthOrchestrator.tsx` | Aktif — Autentikasi, `ReleaseStageService`, `policyEngine` |
| `collaboration` | `CollaborationOrchestrator.tsx` | Aktif — `Share & Versions Drawer` (`Publish · People & Links · History`), `VaultPublishService`, diff viewer |
| `community` | `CommunityOrchestrator.tsx` | Aktif — `Public Profile` (`Works`/`Vaults`/`Network`), `/explore`, `RESERVED_SLUGS`, Achievements (`5G`) |
| `dashboard` | `DashboardOrchestrator.tsx` | Aktif — Hub portofolio vault `/profile`, Creator Strip, Mode Starters |
| `editor` | `EditorOrchestrator.tsx` | Aktif — Editor CM6, `EditorPropertiesPanel`, Note Templates, `<InteractiveTable />` |
| `graph` | `GraphOrchestrator.tsx` | Aktif — Satu mesin Canvas2D (`Free-Force` + solver deterministik), `.sidra/mindmap-layout.json` |
| `metadata` | `MetadataOrchestrator.tsx` | Aktif — Indexing wikilinks/backlinks/YAML via Web Worker (`aho-corasick`) |
| `settings` | `SettingsOrchestrator.tsx` | Aktif — `Workspace Settings`, `Workspace Setup`, `UnifiedConfigEngine`, `PortableJsonConfigEditor`, `HelpHint` |
| `sync` | `SyncOrchestrator.tsx` | Aktif — `SyncCoordinator`, `SyncEngine`, antrean offline, PWA |
| `vault` | `VaultOrchestrator.tsx` | Aktif — `VaultManager`, FS Access API, IndexedDB, import/export & `.sidra/` assets |
| `vcs` | `VcsOrchestrator.tsx` | Aktif — Tab kiri `Versions` (`Timeline · Proposals · Branches`), Checkpoint, `vcsDiffEngine` |
| `workspace` | `WorkspaceOrchestrator.tsx` | Aktif — Shell multi-pane `/editor`, 6 UI Registries, `WorkspaceModeContract`, `Canvas`/`Explorer`, `Study` Mode |
| *Retired → `_archive/src/`* | `prototype/` · `domains/public-reader/` | **Retired/Frozen** — Diarsipkan sentral di `_archive/src/` (`_archive/MIGRATION-MAP.md`) |

### Batas Layanan & Disiplin Impor (Mencegah Siklus Domain)

1. **Pemisahan 3 Makna "API":**
   - **Internal Domain Services (`src/domains/*/shared/api/`):** Layanan internal domain (bukan kontrak publik).
   - **Extension SDK (`@sidra/sdk`, `src/sdk/`):** 11 Domain API Facades (`app.*`) untuk plugin & First-Party Core Plugins.
   - **External HTTP / MCP API *(Scheduled Fase 6B · `v0.7.0`)*:** Belum aktif (dijadwalkan via Supabase Edge Functions).
2. **Aturan Ketergantungan Antar-Domain:** Dilarang mengimpor internal store/helper domain lain secara memutar (*target Fase 1D: memotong 16 siklus timbal-balik menjadi `<= 4` melalui kontrak tipe bersama di `src/global/types/` dan public barrel domain*).
3. **Headless Controller (`<= 300` baris):** `Orchestrator` → pure view `.tsx` (`<= 300` LOC) → `use<Feature>Controller.ts` + pure Zustand actions.
