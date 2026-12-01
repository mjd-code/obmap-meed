---
title: Glosarium Kanonik Sidra (v2 — 5-Layer Taxonomy)
status: done
updated: 2026-11-23
summary: Kamus istilah baku 5-lapis ortogonal Sidra untuk produk, 4-Scope Config, Interface Profiles, Companion Notes, Epistemic Rigor, & istilah pensiun.
---

# Glosarium Kanonik Sidra

Prinsip utama: **One Word = One Concept** — setiap istilah hanya merujuk ke **1 konsep tunggal** di bawah **5 Lapisan Taksonomi** ([ADR-0023](../3-architecture/decisions/0023-five-layer-orthogonal-taxonomy-and-lens-retirement.md)).

### Lapisan 1 · Data Layer (*Unopinionated Plaintext*)

| Istilah Kanonik | Definisi Baku |
| :--- | :--- |
| **Vault** | Repositori berkas pengetahuan (FS API, IDB, atau Supabase) berisi folder, `.md`, media, dan **`.sidra/`**. |
| **Folder & Note** | **Folder** (kontainer modul/direktori) dan **Note** (berkas `.md` + YAML Frontmatter terisolasi di `EditorPropertiesPanel.tsx`). |
| **Link & Cross-Vault Citation** | Tautan internal `[[note]]` atau sitasi lintas-penulis `[[@username/vaultSlug/noteSlug]]` berlisensi default `CC BY-SA 4.0`. |

### Lapisan 2 · Workspace Mode (*Vault Behavioral Contract*)

| Istilah Kanonik | Definisi Baku |
| :--- | :--- |
| **Workspace Mode** | Kontrak perilaku vault (`mode.primary_mode` di `.sidra/config.json`) tanpa mengunci isi `.md`: **`Freeform`** (#1, nol gate/warning YAML), **`Atlas`** (#2, Canvas-first + Claim/Evidence inspector), **`Studio`** (#3, Focus Editor + Chapters + Live Preview), & **`Study`** (#4, **`Author View`** bebas gate vs **`Learner View`** dengan gate & progres terisolasi di `learner_progress`). |

### Lapisan 3 & 4 · Workspace Views & Canvas Layout

| Istilah Kanonik | Definisi Baku |
| :--- | :--- |
| **Workspace View & Leaf** | Permukaan kerja tab (`Leaf`, state di `.sidra/workspace-state.json`): **`Document`** (CM6), **`Canvas`** (1 mesin Canvas2D: `Free-Force` D3 organik vs solver deterministik `Mindmap`/`Org`/`Timeline`/`Fishbone`/`Argument Map`/`Skill Tree` dengan `fx`/`fy` terkunci), & **`Explorer Views`** (`Table`, `Cards`, `Tree` turunan `.md`+YAML). |

### Lapisan 5 · Public Format, Profile & Explore Jujur

| Istilah Kanonik | Definisi Baku |
| :--- | :--- |
| **Public Format & `Works`** | Format publik `/@:username` & `/explore` (`atlas\|publication\|course\|template`). **`Published Work` (`Works`)** = karya terbitan (Vault/Folder/Note), berbeda dari daftar repo **`Vaults`** & `RESERVED_SLUGS`. |
| **Courses Taught vs My Learning** | **Courses Taught** = `course` buatan author; **My Learning** = kursus yang diikuti Learner (`course_enrollments` & `learner_progress`, private-by-default). |
| **Cited By vs References** | **Cited By** = sitasi masuk lintas-vault (`cites\|supports\|refutes\|extends` + `context_excerpt`); **References** = rujukan keluar. **Topic Hub** (`topic:<slug>`) mengagregasi klaim berversi `?v=N`. |

### Platform, 4-Scope Config, UX & SDK

| Istilah Kanonik | Definisi Baku |
| :--- | :--- |
| **Scope A, B, C & D** | **Scope A (`UserPreferencesStore`)** = preferensi global (`--sidra-*`, font, a11y, hotkeys, `chrome`, `locale` `en\|id`, `settingsTier`, **`interfaceProfile`** `Minimal\|Balanced\|Pro\|Custom`), portabel mandiri di `personal_advanced` (`sidra-preferences.v4.json`), tak pernah ikut Fork. **Scope B** = `.sidra/config.json` v4 portabel (`vault_advanced`). **Scope C** = state volatil (`.sidra/workspace-state.json`, `mindmap-layout.json`, `SidraAssetsDB` `plugin_kv`/`derived_media_index`/`spaced_repetition_state`). **Scope D** = Server RLS (`People & Links` & `Publish`). |
| **Companion Note & Spaced Repetition** | `.md` pendamping media asli ber-deep anchor (`#page=`, CFI, `#t=`, `#xywh=`) + kartu `Q :: A` / `{{cloze}}` dengan jadwal FSRS/SM-2 eksklusif di Scope C (**nol mutasi `.md`**). |
| **`Workspace Settings` & `Workspace Setup`** | **`Workspace Settings`** (`Setup 1 · Personal 8 · Vault 8`) satu pusat pengaturan (`personal_*` Scope A ≠ `vault_*` Scope B), **`Workspace Setup`** (`workspace_setup`: `Quick Setup`/`Full Setup` + 4-Surface Live Preview), `WorkspaceLayoutPopover` (`Layout`), `ReaderQuickPreferencesPopover` (`Aa`), `<HelpHint />`, & **Zone Placement Contract** 5 zona `/editor`. |
| **Versi, `Work Scope` & Safety Gate** | Empat istilah manusiawi: **`Auto-Save`** (revisi mikro), **`Checkpoint`** (titik aman VCS), **`Published Release`** (`?v=N` abadi), **`Change Proposal`** (`KMR`, plus **`Branches`** eksperimen); **`Backup`** khusus ekspor berkas. `Work Scope` (`vault\|folder\|note`) via **`VaultPublishService`** + *Privacy Safety Gate* (mengecualikan `visibility: private`) + *Preview as Public*. |
| **Epistemic Achievements & Topic Flairs** | **`Achievement Badge`** (12 lencana 4 tingkat *Bronze→Evergreen* dihitung RPC server + *Provenance Modal*), **`Community Trophy`** (trofi 1-kali), **`Topic Flair`** (`topic:<slug>` di samping `@handle`), & **`Private Study Milestone`** (Owner-Only di `My Learning`). |
| **Platform Core** | `ReleaseStageGate` (`stage_1_partner`→`stage_3_commercial_ga`), `@sidra/sdk` v1 (`app.*`, 6 UI Registries, **Extension Safe Mode**), & `Universal Font Engine`. |
| **Fase (`<Angka><Huruf>`)** | Kode milestone produk/rekayasa baku Sidra (`0A`–`7C` untuk `Fase 0–7`, pola `/^\d+[A-Z]$/`) pada [`roadmap.md`](roadmap.md) & frontmatter `phases:` seluruh 23 spec. |

### Ketajaman Epistemik, Learning Rigor & Upstream Sync (`ADR-0032`)

| Istilah Kanonik | Definisi Baku |
| :--- | :--- |
| **Contextual Sparks & `Spark Intent`** | Reaksi terstruktur pada karya/note publik: `clear_explanation \| novel_connection \| alternative_perspective \| resource_tip` (`UNIQUE` per user/work/intent). |
| **Mastery Tier vs `epistemic_stages`** | **`mastery_tier`** = penguasaan pembelajar (`explored\|synthesized\|applied` di `learner_progress` + `mentor` read-only view, `applied` wajib `artifact_work_id`); **`epistemic_stages`** = kematangan catatan (Scope B: `seedling\|budding\|evergreen`). |
| **Vitality Decay ($H_{\text{eff}}$) & Quick Recall** | Peluruhan kesegaran Scope C (`Vibrant\|Warm\|Dormant\|Cold`, nol mutasi `.md`, tak pernah hapus artefak) yang dipulihkan *Quick Recall* 30–90s (`Hazy\|Clear\|Crystal Clear`). |
| **Active Curriculum Slots & Parking Lot** | Batas lunak kursus aktif di `Study` Learner View (default `3` via `slot_status`) + daftar `.md` *Parking Lot* non-blocking untuk topik cadangan / *Scoped Rabbit-Hole*. |
| **Scoped Fork & Upstream Sync** | Fork `full\|selective\|remix` (`vault_forks`) dengan diff per-node via `vcsDiffEngine.ts`, *restore point*, & *Detach* tanpa menimpa catatan lokal atau Scope A. |
| **Proof-of-Work Artifact & Struggle Log** | `Published Work` pembuktian karya nyata tertaut ke kurikulum (`curriculum_source_work_id`) beserta catatan hambatan opsional (*Struggle Log*). |
| **Consolidation Nudge (Opt-in)** | Pengingat lunak rasio Input–Output 14 hari ($R_{IO}$) khusus `Study` Learner View; opsional, mudah di-dismiss, dilarang memblokir `.md`. |

### Istilah Lama yang Dipensiunkan

Istilah kiri dilarang muncul di kode/dokumentasi aktif di luar bagian ini (dicek `npm run docs:check`):

| Istilah Terlarang / Dipensiunkan | Pengganti Kanonik Sidra (v2) |
| :--- | :--- |
| `obmap` / `ObMap` / `ObmapConfigDB` / `.obmap` | **Sidra** / `SidraConfigDB` / `.sidra/` |
| `obmap-meed` / `vite_react_shadcn_ts` | **`sidra-app`** |
| `.vk/` / `@vk/sdk` / `VkConfigDB` | **`.sidra/`** / **`@sidra/sdk`** / **`SidraConfigDB`** |
| `.app/config.json` / `@app/sdk` | **`.sidra/config.json`** / **`@sidra/sdk`** |
| `--vk-*` / `vk-text-*` | **`--sidra-*`** / **`sidra-text-*`** |
| `Helicopter View` / panel terpisah `Deep Explorer` | **`Canvas` View** + **`Explorer Views`** |
| `Active Workspace Lens` / `Presentation Lens` | **`Workspace Mode`** / **`Workspace View`** / **`Public Format`** |
| `Academy` (nama Workspace Mode) / `VaultModeSelector` | **`Study` Mode** (`course` format) / **`VaultStorageSelector`** |
| `/p/:username` / `vk_` (API key prefix) | **`/@:username`** & **`/:username`** / `sidra_pat_` (Fase 6) |
| `Alternative Lens` / `Lensa Niat` | **`Spark Intent`** (`alternative_perspective`) |
| `Wave <N>` / `Fase 4.5` / `F4-*` / `W0-*` | **`Fase <Angka><Huruf>`** (`Fase 0–7`, mis. `Fase 4A`, `Fase 5D`, `Fase 7A`) |
| `Settings Hub` / `This Vault` / `Account` *(kategori lama)* | **`Workspace Settings`** (`Setup` · `Personal` · `Vault` + pil nama vault aktif) |
| `Setup Studio` / `Guided Studio` / `Versions Studio` / `Token Studio` | **`Workspace Setup`** (`workspace_setup`), **`Versions`** (sidebar tab), **`Color Tokens`** (`Studio` khusus Mode) |
| `Draft Branch` / `Publish ?v=N Snapshot` / `Customize this surface` | **`Experiment Branch`** (`Draft` khusus unpublished status), **`Published Release` (`vN`)**, TopBar **`Layout`** / Doc Header **`Aa · Reading & Writing`** |
| `Quick Deep Explorer Lens` / `Vaults Dashboard` | **`Explorer Views`** (`Table`/`Cards`/`Tree`) / **`Vault Overview`** (`vault_overview`) |
