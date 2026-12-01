---
title: Sidra Master Roadmap, Progresi Versi & Sistem Pengkodean Fase 0–7
status: partial
updated: 2026-12-01
summary: Peta induk komprehensif progresi versi, Fase 0-7 (<Angka><Huruf>), prasyarat teknis, dan status seluruh 23 spec dari v0.0.0 hingga GA v1.0.0 (AI & Billing di Fase 7).
depends_on: ["docs/1-product/product.md", "docs/3-architecture/overview.md", "docs/3-architecture/data-and-security.md"]
---

# Master Roadmap & Peta Fase Rilis (`Fase 0–7` · `v0.0.0` → `v1.0.0`)

Dokumen ini menjadi peta tunggal progresi versi dan eksekusi teknis Sidra. Dokumen ini dikecualikan dari batas ukuran per-file pada [`docs-rules.md`](../4-engineering/docs-rules.md) agar seluruh riwayat rilis, prasyarat teknis, jalur paralel, rincian deliverable, dan *Exit Gate* tercatat lengkap (kontrak teknis mendalam berada di [Arsitektur Sistem](../3-architecture/overview.md) & [Skema Data & Keamanan](../3-architecture/data-and-security.md)).

---

## 1. Standar Pengkodean `Fase <Angka><Huruf>`, Stage Gate & Tier

1. **Gramatika ID Baku (`/^\d+[A-Z]$/`):** Seluruh milestone memakai istilah tunggal **`Fase`** berkode `<Angka><Huruf>` (`0A`–`7C`) di atas **integer murni `Fase 0–7`**, divalidasi silang dengan frontmatter `phases:` 23 spec oleh `npm run docs:check` *(istilah pensiun: [`glossary.md`](glossary.md))*.
2. **Khusus Milestone Produk & Rekayasa:** Rilis patch `docs/*` / `fix/*` (`v0.3.1`, `v0.4.1`, `v0.4.2`, `v0.4.3`, `v0.5.5`) **tidak** diberi kode Fase baru dan dicatat di [`CHANGELOG.md`](../changelog/CHANGELOG.md) *(baseline dokumen aktif saat ini: Docs v2.1 + `ADR-0033`/`0034` + Sistem Pengkodean `Fase 0–7`)*. **Catatan `v0.5.8`:** dirilis lokal sebagai *Hardening & Stabilization* tanpa kode Fase; `5F` tetap `planned` dan target versinya perlu dijadwal ulang.
3. **Target Versi Masa Depan:** Ditulis sebagai rentang atau milestone target (`v0.5.6`–`v0.5.11`, `v0.6.0`…`v1.0.0`) dan hanya dikunci ke angka patch eksak setelah resmi `SHIPPED`.
4. **Prasyarat Teknis Murni:** Kolom `Prasyarat` hanya mencatat dependensi teknis langsung; urutan bisnis tercermin pada `Stage` & `Target Versi`, alur lanjutan pada diagram DAG dan `graph.json`.
5. **Tiga Stage Gate (`ReleaseStageGate`):** `stage_1_partner` (`v0.0.0–v0.3.0`) → `stage_2_community_beta` (`v0.3.1–v0.5.11`) → `stage_3_commercial_ga` (`v0.6.0–v1.0.0`).
6. **Empat Execution Tiers:**
   - **`SHIPPED`**: Selesai di `main`, lolos `npm run verify` + Scorecard `10.00/10`, dan ditag SemVer.
   - **`MANDATORY`**: *Hard blocker* menuju Commercial GA `v1.0.0`.
   - **`RECOMMENDED`**: Pembeda strategis berdaya ungkit tinggi; dapat dijalankan paralel begitu `Prasyarat` terpenuhi.
   - **`OPTIONAL`**: Kandidat *deferrable* / `exp/*`; dapat ditunda tanpa mengganggu arsitektur inti atau GA.

---

## 2. Visual Execution DAG (`Fase 4–7`)

```mermaid
flowchart LR
    BASE["Baseline SHIPPED<br/>Fase 0A–5C + Patch v0.5.5"] --> P5D["5D · v0.5.6 (SHIPPED)<br/>Workspace Setup, Workspace Settings<br/>(Setup 1·Personal 8·Vault 8) & Chrome"]
    P5D --> P5E["5E · v0.5.7 (SHIPPED)<br/>Share·Access·Versions + Folder<br/>Publishing SQL & Safety Gate"]
    P5E --> P5F["5F · v0.5.8 (MANDATORY)<br/>100% i18n EN/ID + Bundle Perf<br/>+ Real RLS & Playwright E2E"]
    P5F --> P5G["5G · v0.5.9 (RECOMMENDED)<br/>Epistemic Achievement Badges,<br/>Community Trophies & Flairs"]
    P5G --> P5H["5H · v0.5.10 (RECOMMENDED)<br/>Study Flow Non-Blocking<br/>(Slots, MVP Path, Re-Entry)"]
    P5H --> P5I["5I · v0.5.11 (OPTIONAL)<br/>Opt-in I/O Nudge &<br/>Manual Feynman Self-Check"]

    P5G --> P6A["6A · v0.6.0 (MANDATORY · Stage 3)<br/>Organization Teamspaces,<br/>Study Roles & Yjs CRDT"]
    P6A --> P6B["6B · v0.7.0 (MANDATORY)<br/>External REST/MCP API (sidra_pat_)<br/>& Verified @sidra/sdk Directory"]
    P6A --> P6C["6C · v0.8.0 (OPTIONAL)<br/>Async Pods, Open Questions,<br/>Energy Queue & Pruning"]
    P6B --> P6D["6D · v0.8.x (MANDATORY)<br/>60 FPS (2k), <250KB, LCP <2s,<br/>WCAG 2.2 AA & Security Audit"]

    P6D --> P7A["7A · v0.9.0 (FINAL STAGE · RECOMMENDED)<br/>Local-First AI (Ollama/WebLLM/BYOK),<br/>Local RAG/OCR & 3 Epistemic Coaches"]
    P7A --> P7B["7B · v0.9.5 (FINAL STAGE · MANDATORY)<br/>Dynamic Plans, Quotas & Billing<br/>(/admin, Xendit/Midtrans → Stripe)"]
    P7B --> P7C["7C · v1.0.0 (MANDATORY)<br/>Public Commercial GA<br/>(23/23 Specs Done · Scorecard 10/10)"]
```

---

## 3. Progresi Versi & Peta Fase Rilis (`Fase 0–7`)

### 3A. Fondasi Terpasang (`SHIPPED`)

| Fase | Target Versi | Stage | Tier & Status | Prasyarat | Ringkasan & Spec Kunci |
| :---: | :---: | :---: | :---: | :---: | :--- |
| `0A` | `v0.0.0`–`v0.0.3` | `stage_1` | **`SHIPPED`** (`done`) | `—` | Cutover `Sidra`, 1 baseline SQL beku, Docs v2, Git lifecycle (`work:start/ship`), arsip sentral `_archive/`, & test 2-lapis ([`auth-and-roles`](../2-specs/auth-and-roles.md), [`vault-storage`](../2-specs/vault-storage.md), [`sync`](../2-specs/sync.md), [`graph-engine`](../2-specs/graph-engine.md), [`editor`](../2-specs/editor.md)) |
| `0B` | `v0.0.4`–`v0.0.9` | `stage_1` | **`SHIPPED`** (`done`) | `0A` | Header 3-zona, `SettingsHub` awal, 0 ESLint warning, `/explore` + `/:username`, Essential VCS/KMR, & blueprint enterprise ([`settings-hub`](../2-specs/settings-hub.md), [`explore`](../2-specs/explore.md), [`profile`](../2-specs/profile.md), [`share-access-versions`](../2-specs/share-access-versions.md)) |
| `0C` | `v0.0.10`–`v0.0.14` | `stage_1` | **`SHIPPED`** (`done`) | `0B` | Platform `.sidra/` parity, Appearance v2 `--sidra-*` + FontEngine, Composable Chrome 6 Registries, `@sidra/sdk` v1, & Tier 1 Sandbox ([`workspace-chrome`](../2-specs/workspace-chrome.md), [`sidra-config`](../2-specs/sidra-config.md), [`sdk-and-themes`](../2-specs/sdk-and-themes.md), [`vault-storage`](../2-specs/vault-storage.md)) |
| `0D` | `v0.1.0`–`v0.1.6` | `stage_1` | **`SHIPPED`** (`done`) | `0C` | Konsolidasi 43 `#symbol` anchors, kurikulum 2-semester, Audit P0–P3 XSS/WCAG/perf, Domain #13 `dashboard` & Profile Hub ([`dashboard`](../2-specs/dashboard.md), [`auth-and-roles`](../2-specs/auth-and-roles.md), [`sync`](../2-specs/sync.md), [`graph-engine`](../2-specs/graph-engine.md), [`settings-hub`](../2-specs/settings-hub.md)) |
| `0E` | `v0.1.7` | `stage_1` | **`SHIPPED`** (`done`) | `0D` | Konstitusi Produk v2: Taksonomi 5-Lapis Ortogonal, pensiun `Lens`/`Academy`, 4-Scope Config, & Anti-Watermelon `docs:check` ([`product.md`](product.md), [`glossary.md`](glossary.md), [`0029`](../3-architecture/decisions/0029-anti-watermelon-governance-coupling-and-bundle-budgets.md)) |
| `1A` | `v0.1.8` | `stage_1` | **`SHIPPED`** (`done`) | `0E` | Hapus dead deps & duplikat Supabase types, fix PWA `/profile?tab=vaults`, entry `< 350 KB`, lazy blueprint seeds, & rename `VaultStorageSelector` ([`vault-storage`](../2-specs/vault-storage.md)) |
| `1B` | `v0.1.9` | `stage_1` | **`SHIPPED`** (`done`) | `1A` | Pemisahan 4-Scope Config (`UserPreferencesStore` vs `.sidra/config.json` v4 Zod vs `SidraAssetsDB` `plugin_kv`), migrator *lossless* v3→v4, & Fork aman ([`0026`](../3-architecture/decisions/0026-four-scope-config-separation-and-manifest-v4.md), [`sidra-config`](../2-specs/sidra-config.md), [`workspace-chrome`](../2-specs/workspace-chrome.md)) |
| `1C` | `v0.1.10` | `stage_1` | **`SHIPPED`** (`done`) | `1B` | Pensiun `pluginRegistry.ts`, pemurnian `corePlugins.ts` via `app.*`, pembekuan `ApiKeyService`, & *Honest UI Purge* Profile/Explore ([`0027`](../3-architecture/decisions/0027-honest-profile-explore-and-study-lms-entity-ontology.md), [`sdk-and-themes`](../2-specs/sdk-and-themes.md), [`profile`](../2-specs/profile.md), [`explore`](../2-specs/explore.md), [`dashboard`](../2-specs/dashboard.md)) |
| `1D` | `v0.2.0` | `stage_1` | **`SHIPPED`** (`done`) | `1C` | `100%` domain test floor (`13` domain + `src/sdk`), `0` komponen `.tsx > 300` LOC, & pangkas siklus impor domain `16 → <= 4` ([`auth-and-roles`](../2-specs/auth-and-roles.md), [`sync`](../2-specs/sync.md), [`sdk-and-themes`](../2-specs/sdk-and-themes.md), [`share-access-versions`](../2-specs/share-access-versions.md)) |
| `2A` | `v0.2.1` | `stage_1` | **`SHIPPED`** (`done`) | `1D` | Unified `Canvas` View (1 Canvas2D engine) + `Explorer Views` (`Table`, `Cards`, `Tree`), nol SVG statis, & *Physical Refactoring* + Visual Diff ([`canvas-and-views`](../2-specs/canvas-and-views.md), [`graph-engine`](../2-specs/graph-engine.md)) |
| `2B` | `v0.2.2` | `stage_1` | **`SHIPPED`** (`done`) | `1B` | Unified 2-Level Templates (`.sidra/templates/*.md` + `{{title}}`/`{{date}}`/`{{mode}}` + `/template`) & lazy Vault Starters 4 Mode ([`templates-and-i18n`](../2-specs/templates-and-i18n.md), [`editor`](../2-specs/editor.md)) |
| `2C` | `v0.2.3` | `stage_1` | **`SHIPPED`** (`done`) | `2A, 2B` | Kontrak perilaku nyata `WorkspaceModeContract`: **`Freeform → Atlas → Studio`** di `WorkspaceOrchestrator` & `EditorOrchestrator` ([`workspace-modes`](../2-specs/workspace-modes.md)) |
| `2D` | `v0.3.0` | `stage_1` | **`SHIPPED`** (`done`) | `2C` | **`Study` Mode** split tegas `Author View` vs `Learner View`, isolasi `learner_progress` di `SidraAssetsDB` Scope C, & cutover `Study` ([`study-mode`](../2-specs/study-mode.md)) |
| `3A` | `v0.3.2` | `stage_2` | **`SHIPPED`** (`done`) | `2D` | Typed `en`/`id` i18n, `<HelpHint />`, Compact Editor Chrome, *Hover Preview Card*, & Universal Omnibar `Ctrl/Cmd+K` ([`editor`](../2-specs/editor.md), [`templates-and-i18n`](../2-specs/templates-and-i18n.md), [`0030`](../3-architecture/decisions/0030-interface-profiles-compact-chrome-and-omnibar.md)) |
| `3B` | `v0.3.3` | `stage_2` | **`SHIPPED`** (`done`) | `3A` | Progressive `<SettingsHub />` (`Essentials` 5 vs `Advanced` 5), badge scope `Personal`/`This Vault`, live `Interface Profile`, & *in-place customizer* ([`settings-hub`](../2-specs/settings-hub.md)) |
| `3C` | `v0.4.0` | `stage_2` | **`SHIPPED`** (`done`) | `3B` | In-Memory Live Sandbox `< 65 KB` gzip pada `/`, Local-First Immediate Start tanpa akun, & 5-Persona Intent Onboarding `< 90s` ([`onboarding`](../2-specs/onboarding.md)) |
| `4A` | `v0.4.4` | `stage_2` | **`SHIPPED`** (`done`) | `1B, 2D` | Migrasi SQL sosial jujur (`20261123080000`), Evidence-Gated `learner_progress` (`CHECK` + RLS), `work_sparks`, `vault_forks`, `PolicyEngine`, & `SocialWorksService` ([`data-and-security.md`](../3-architecture/data-and-security.md), [`profile`](../2-specs/profile.md), [`explore`](../2-specs/explore.md), [`share-access-versions`](../2-specs/share-access-versions.md)) |
| `4B` | `v0.4.5` | `stage_2` | **`SHIPPED`** (`done`) | `4A` | Wiring DB `/@:username`, `/profile`, `/explore`, & `ShareDrawer` (`?v=N`), Topic Hub (`topic:<slug>`), 1-Click Cite (5 format), `PublicReader` TOC/Mini-Graph, & ORCID ([`profile`](../2-specs/profile.md), [`explore`](../2-specs/explore.md), [`dashboard`](../2-specs/dashboard.md)) |
| `4C` | `v0.4.6` | `stage_2` | **`SHIPPED`** (`done`) | `4A, 4B` | Contextual Sparks (`spark_intent` tanpa `"Lens"`), Proof-of-Work Lineage (`Works` + Struggle Log), & Skill Constellation nyata ([`profile`](../2-specs/profile.md), [`explore`](../2-specs/explore.md)) |
| `4D` | `v0.5.3` | `stage_2` | **`SHIPPED`** (`done`) | `4A` | Scoped Fork (`full\|selective\|remix`) & Non-Destructive Upstream Sync via `vcsDiffEngine.ts` ([`explore`](../2-specs/explore.md), [`share-access-versions`](../2-specs/share-access-versions.md)) |
| `5A` | `v0.5.0` | `stage_2` | **`SHIPPED`** (`done`) | `1B` | Multi-Format Media 4-Lapis (PDF/EPUB/Audio/Video/Gambar), Companion `.md`, Deep Anchors, & lazy viewers ([`media-and-annotations`](../2-specs/media-and-annotations.md), [`0031`](../3-architecture/decisions/0031-multiformat-companion-annotations-and-self-directed-learning.md)) |
| `5B` | `v0.5.1` | `stage_2` | **`SHIPPED`** (`done`) | `2B, 2C` | 6 Official Epistemic `.md` Templates + field soft `source_tier` di `Atlas` Inspector ([`learning-tools`](../2-specs/learning-tools.md)) |
| `5C` | `v0.5.2` | `stage_2` | **`SHIPPED`** (`done`) | `1B` | Spaced Repetition (`Q::A`/cloze), Quick Recall (30–90s), Vitality Decay pure TS Scope C, & Web/Wikipedia Importer ([`learning-tools`](../2-specs/learning-tools.md)) |
| `5D` | `v0.5.6` | `stage_2` | **`SHIPPED`** (`done`) | `2A, 3B` | Opt-In `Workspace Setup` (`Quick`+`Full`+4-Surface Preview), `Workspace Settings` (`Setup 1·Personal 8·Vault 8`), `PortableJsonConfigEditor`, modernisasi sub-settings + `Vault Overview`, Chrome Zone Contract, Omnibar `Ctrl+K` ([`settings-hub`](../2-specs/settings-hub.md), [`workspace-chrome`](../2-specs/workspace-chrome.md), [`canvas-and-views`](../2-specs/canvas-and-views.md), [`sidra-config`](../2-specs/sidra-config.md)) |
| `5E` | `v0.5.7` | `stage_2` | **`SHIPPED`** (`done`) | `4D, 5D` | Human-First `Share & Versions Drawer` (`Publish · People & Links · History`), sidebar `Versions`, Folder Publishing SQL (`20261124090000`), Safety Gate, *Preview as Public*, 6 peran DB nyata ([`share-access-versions`](../2-specs/share-access-versions.md), [`auth-and-roles`](../2-specs/auth-and-roles.md), [`vault-storage`](../2-specs/vault-storage.md), [`explore`](../2-specs/explore.md)) |

### 3B. Peta Eksekusi Aktif & Mendatang (`MANDATORY | RECOMMENDED | OPTIONAL`)

| Fase | Target Versi | Stage | Tier & Status | Prasyarat | Ringkasan & Spec Kunci |
| :---: | :---: | :---: | :---: | :---: | :--- |
| `5F` | `v0.5.8` | `stage_2` | **`MANDATORY`** (`planned`) | `5D, 5E` | `100%` codebase i18n EN/ID per-domain + `HardcodedUiStringGuard`, `Public Profile` vs `Personal` polish, Dashboard/Onboarding/404, lazy `vendor-cm6` (`< 250KB`), RLS SQL Contracts & Playwright E2E ([`templates-and-i18n`](../2-specs/templates-and-i18n.md), [`dashboard`](../2-specs/dashboard.md), [`onboarding`](../2-specs/onboarding.md), [`editor`](../2-specs/editor.md)) |
| `5G` | `v0.5.9` | `stage_2` | **`RECOMMENDED`** (`planned`) | `4C, 5E, 5F` | Honest Epistemic Achievement Badges (12 tiered), Community Trophies, Earned Topic Flairs, Provenance Modal, server RPC (`20261124120000`), opt-in privacy ([`achievements-and-badges`](../2-specs/achievements-and-badges.md), [`profile`](../2-specs/profile.md), [`explore`](../2-specs/explore.md)) |
| `5H` | `v0.5.10` | `stage_2` | **`RECOMMENDED`** (`planned`) | `4A, 5B, 5C` | Study Flow non-blocking (`Study` Learner only): Self-Enroll, Prerequisite Map, Active Slots (soft 3), MVP Path, Re-Entry (`>7d`), Rabbit-Hole ([`learning-tools`](../2-specs/learning-tools.md)) |
| `5I` | `v0.5.11` | `stage_2` | **`OPTIONAL`** (`planned`) | `5C, 5H` | Opt-in 14d I/O Balance Nudge ($R_{IO}$) & Manual Feynman Self-Check *side-by-side* ([`learning-tools`](../2-specs/learning-tools.md)) |
| `6A` | `v0.6.0` | `stage_3` | **`MANDATORY`** (`planned`) | `1B, 5E` | Organization Teamspaces, Admin-Locked Manifest (`org_policy`), Study Roles (`student`/`teacher`/`institution_admin`), & Yjs CRDT Real-Time Collaboration ([`auth-and-roles`](../2-specs/auth-and-roles.md)) |
| `6B` | `v0.7.0` | `stage_3` | **`MANDATORY`** (`planned`) | `6A` | Official External REST/MCP API (`sidra_pat_` prefix + rate limit) & Verified `@sidra/sdk` Extension Directory ([`sdk-and-themes`](../2-specs/sdk-and-themes.md), [`data-and-security.md`](../3-architecture/data-and-security.md)) |
| `6C` | `v0.8.0` | `stage_3` | **`OPTIONAL`** (`idea`) | `5H, 6A` | Async Learning Pods, Open Questions & Epistemic Threads di Topic Hub, Adaptive Energy/Time Queue & Concept Pruning ([`learning-tools`](../2-specs/learning-tools.md)) |
| `6D` | `v0.8.x` | `stage_3` | **`MANDATORY`** (`planned`) | `5F, 6A, 6B` | Performance, Accessibility & Security Hardening: Canvas2D `60 FPS` (2k node), entry `< 250 KB`, LCP `< 2.0s`, WCAG 2.2 AA, & penetration/RLS audit ([`product.md`](product.md)) |
| `7A` | `v0.9.0` | `stage_3` | **`RECOMMENDED`** (`idea`) | `5A, 6D` | **FINAL STAGE:** Local-First AI (`Ollama`/`WebLLM`/`BYOK` Scope A), Whisper/OCR RAG di `derived_media_index`, Zotero `.bib`/`@citekey`, & 3 Epistemic Coaches ([`ai`](../2-specs/ai.md)) |
| `7B` | `v0.9.5` | `stage_3` | **`MANDATORY`** (`planned`) | `1B, 6A, 6D` | **FINAL STAGE:** Dynamic Plans, Entitlements & Quotas DB (`/admin`, Xendit/Midtrans → Stripe) & non-destructive 7-day downgrade ([`billing`](../2-specs/billing.md)) |
| `7C` | **`v1.0.0`** | `stage_3` | **`MANDATORY`** (`planned`) | `6D, 7B` | **Public Commercial GA** (`--bump major`, `23/23` specs `done`, Scorecard `10.00/10`, open export `.md` + JSON Graph, lulus unit + RLS + Playwright E2E) |

---

## 4. Rincian Deliverables, Jalur Paralel & Exit Gate per Fase (`Fase 4–7`)

- **Jalur Kritis GA:** `5D → 5E → 5F → 6A → 6B → 6D → 7B → 7C`.

### `Fase 4` (`4A`–`4D` · `v0.4.4`–`v0.5.3` · `SHIPPED`) — Sosial Jujur & Upstream Sync
- Exit Gate terpenuhi pada `v0.5.3` (SQL `20261123080000`, RLS simetris, Works/Topic Hub/Cite/Sparks, Scoped Fork & Upstream Sync); rincian di tabel 3A.

### `Fase 5` (`5A`–`5I` · `v0.5.0`–`v0.5.11`) — Kualitas Platform, Folder Publishing & Epistemic Rigor
- **`5A`–`5C` + Patch `v0.5.5` (`SHIPPED`):** Media 4-Lapis, 6 Epistemic Templates, Spaced Repetition + Vitality, Editor Table resize (rincian di tabel 3A).
- **`5D` (`v0.5.6` · `SHIPPED`):** Workspace Setup & Workspace Settings (`Setup 1 · Personal 8 · Vault 8`), `<PortableJsonConfigEditor />`, Chrome Zone Contract, Omnibar `Ctrl+K` (rincian di tabel 3A).
- **`5E` (`v0.5.7` · `SHIPPED`):** `Share & Versions Drawer`, Folder Publishing SQL `20261124090000`, Safety Gate, *Preview as Public*, Root/Folder `PublicReader` (rincian di tabel 3A).
- **`5F` (`v0.5.8`):** Kamus i18n `en`/`id` per domain (`~2.000+` keys) + `HardcodedUiStringGuard`, lazy `vendor-cm6` (`< 250KB`), `supabase/tests/rls_security_contracts.sql`, & Playwright E2E 5 alur kritis.
- **`5G` (`v0.5.9`):** SQL `20261124120000_epistemic_achievements_and_badges.sql`, RPC `evaluate_user_achievements`, Provenance Modal, Owner-Only Private Study Milestones ([`achievements-and-badges`](../2-specs/achievements-and-badges.md)).
- **`5H`–`5I` (`v0.5.10`–`v0.5.11`):** Study Flow non-blocking & Opt-in I/O Nudge + Manual Feynman.
- **Exit Gate Fase 5:** Entry `< 250 KB`, `100%` UI `en`/`id`, `createSignedUrl` 100%, `0` kebocoran `visibility: private`, & seluruh spec `5D`–`5G` berstatus `done`.

### `Fase 6` (`6A`–`6D` · `v0.6.0`–`v0.8.x`) & `Fase 7` (`7A`–`7C` · `v0.9.0`–`v1.0.0` · `FINAL STAGE`)
- Rincian deliverable, prasyarat, dan tier per fase (Teamspaces/Yjs `6A`, REST/MCP API `6B`, Pods `6C`, Hardening `6D`, Local AI `7A`, Billing `7B`, GA `7C` `--bump major`) dicatat lengkap pada tabel **3B** di atas; spec terkait: [`ai`](../2-specs/ai.md), [`billing`](../2-specs/billing.md), [`sdk-and-themes`](../2-specs/sdk-and-themes.md).

---

## 5. Status Spesifikasi Fitur (Otomatis dari `docs/2-specs/`)

<!-- GENERATED:START:FEATURE_STATUS_TABLE -->
| Spec | Fase | Domain | Status | Ringkasan |
| :--- | :---: | :--- | :---: | :--- |
| [`achievements-and-badges`](../2-specs/achievements-and-badges.md) | `5G` | `community` | `planned` | Penghargaan epistemik anti-vanity ala GitHub-Reddit (12 tiered Achievement Badges, Community Trophies, Earned Topic Flairs, Provenance Modal, RPC server, & opt-in privacy) pada Fase 5G (v0.5.9). |
| [`ai`](../2-specs/ai.md) | `7A` | `metadata` | `idea` | Integrasi AI lokal-pertama (Ollama, WebLLM), BYO-AI Keys, Local RAG + Whisper/OCR di atas Scope C derived_media_index, Zotero .bib/@citekey, & 3 persona epistemik pada Fase 7A (v0.9.0). |
| [`auth-and-roles`](../2-specs/auth-and-roles.md) | `0A`, `0D`, `1D`, `5E`, `6A` | `auth` | `done` | Autentikasi Supabase, Two-Layer RBAC PolicyEngine simetris dengan Postgres RLS (6 peran kolaborasi 5E & Study roles 6A), 3-stage release gate, dan administrasi /admin. |
| [`billing`](../2-specs/billing.md) | `7B` | `admin` | `planned` | Paket, entitlements, dan kuota server-side dinamis di DB (/admin) pada Fase 7B (v0.9.5) dengan Xendit/Midtrans lalu Stripe, serta non-destructive downgrade (Teamspaces di 6A). |
| [`canvas-and-views`](../2-specs/canvas-and-views.md) | `2A`, `5D` | `graph` | `done` | Melebur Graph, Mindmap, dan Explorer ke 1 Canvas2D + Explorer Views, plus modernisasi vault_canvas_views 2-Column Live Preview parity dengan GraphFloatingDock (5D). |
| [`dashboard`](../2-specs/dashboard.md) | `0D`, `1C`, `4B`, `5D`, `5F` | `dashboard` | `partial` | Kokpit pemilik di /profile & /@:username, Mode Starters, serta komponen bersama <VaultPortfolioGrid /> untuk Profile & Workspace Settings vault_overview (5D, 5F). |
| [`editor`](../2-specs/editor.md) | `0A`, `2B`, `3A`, `5D`, `5F` | `editor` | `partial` | Workbench Reading-First, CM6 Live/Source, Obsidian table, Aa Reading & Writing tergabung (5D), dan lazy-load vendor-cm6 (5F). |
| [`explore`](../2-specs/explore.md) | `0B`, `1C`, `4A`, `4B`, `4C`, `4D`, `5E`, `5G` | `community` | `partial` | Direktori /explore berbasis Public Format, Topic Hub, Typed Citations, Sparks, Hierarchical PublicReader (5E), Topic Flair pills (5G), & Scoped Fork preserving tree (4D, 5E). |
| [`graph-engine`](../2-specs/graph-engine.md) | `0A`, `0D`, `2A` | `graph` | `done` | Mesin Canvas2D tunggal di balik Canvas View yang memisahkan Free-Force D3 vs solver deterministik komposit, Hierarchical Store Bridge, dan .sidra/mindmap-layout.json. |
| [`learning-tools`](../2-specs/learning-tools.md) | `5B`, `5C`, `5H`, `5I`, `6C` | `workspace` | `partial` | Perangkat belajar otodidak & ketajaman epistemik non-blocking (Quick Recall, Vitality Decay Scope C, Active Slots, MVP Path, Re-Entry, Rabbit-Hole, 6 Epistemic Templates, & Wikipedia Importer) pada Fase 5 (5B SHIPPED v0.5.1, 5C SHIPPED v0.5.2, 5H–5I menyusul). |
| [`media-and-annotations`](../2-specs/media-and-annotations.md) | `5A` | `vault` | `done` | Arsitektur 4-lapis untuk PDF, EPUB, Audio, Video, dan Gambar dengan file asli utuh, Companion .md Note, deep anchors, derived index Scope C, dan lazy viewer pada Fase 5A (v0.5.0). |
| [`onboarding`](../2-specs/onboarding.md) | `3C`, `5D`, `5F` | `auth` | `partial` | Landing Live Sandbox (< 65KB gzip), Local-First Start, 5-Persona Onboarding, plus Opt-In FirstVaultSetupFlow (Quick + Full Setup) terlokalisasi EN/ID (3C, 5D, 5F). |
| [`profile`](../2-specs/profile.md) | `0B`, `1C`, `4A`, `4B`, `4C`, `5F`, `5G` | `community` | `partial` | Rute /:username & /@:username (Works, Vaults, Network Constellation/Citations, Private My Learning), batas Public Profile vs Personal Profile Settings (5F), & Pinned Achievements/Flairs (5G). |
| [`sdk-and-themes`](../2-specs/sdk-and-themes.md) | `0C`, `1C`, `1D`, `5D`, `6B` | `settings` | `done` | Ekstensibilitas @sidra/sdk v1 (11 Domain Facades, Extension Safe Mode di vault_advanced 5D, Verified SDK 6B), token 3-tier --sidra-*, Font Engine, & Color Tokens WCAG. |
| [`settings-hub`](../2-specs/settings-hub.md) | `0B`, `0D`, `3B`, `5D` | `settings` | `done` | Workspace Settings kanonik (Setup 1: workspace_setup · Personal 8 · Vault 7 dengan unified Share & Publish), Opt-In Workspace Setup (Quick + Full + 4-Surface Preview), simetri personal_advanced/vault_advanced, & modernisasi sub-settings UI/UX (5D). |
| [`share-access-versions`](../2-specs/share-access-versions.md) | `0B`, `1D`, `4A`, `4D`, `5E` | `collaboration` | `done` | Notion-style 2-tab Share Popover & compact ShareModal (Share · Publish), Page History & Visual Diff (This Note · Vault & Proposals), Hierarchical Folder Publishing SQL, & Privacy Safety Gate (4D, 5E). |
| [`sidra-config`](../2-specs/sidra-config.md) | `0C`, `1B`, `5D` | `settings` | `done` | Pemisahan 4 Scope Konfigurasi (UserPrefs Scope A <-> Vault Manifest v4 Scope B <-> Scope C <-> RLS), simetri PortableJsonConfigEditor & scoped reset aman (5D). |
| [`study-mode`](../2-specs/study-mode.md) | `2D` | `workspace` | `done` | Mode Study (Priority #4) memisahkan tegas Author View (kurikulum & conditioning rules) vs Learner View (sequential gate, checkpoint kuis, KMR, & learner_progress terpisah dari .md kursus). |
| [`sync`](../2-specs/sync.md) | `0A`, `0D`, `1D` | `sync` | `done` | Sinkronisasi cloud Supabase, antrean mutasi offline, perbaikan shortcut PWA, dan kewajiban test suite khusus domain sync. |
| [`templates-and-i18n`](../2-specs/templates-and-i18n.md) | `2B`, `3A`, `5F` | `workspace` | `partial` | Sistem template 2-level, kamus i18n EN/ID per-domain (~2.000+ kunci) dengan 100% cakupan UI + HardcodedUiStringGuard, pembersihan istilah pensiun, & HelpHint (2B, 3A, 5F). |
| [`vault-storage`](../2-specs/vault-storage.md) | `0A`, `0C`, `1A`, `5E` | `vault` | `done` | Isolasi driver penyimpanan multi-strategi (FS Access, IndexedDB, Cloud, Export/Import) dengan kedaulatan plaintext .md, .sidra/, & sinkronisasi node_type hierarkis (5E). |
| [`workspace-chrome`](../2-specs/workspace-chrome.md) | `0C`, `1B`, `5D` | `workspace` | `done` | Arsitektur shell /editor berbasis 6 UI Registry, Zone Placement Contract 5 zona, WorkspaceLayoutPopover, & responsivitas 3-breakpoint WCAG 2.2 AA (0C, 1B, 5D). |
| [`workspace-modes`](../2-specs/workspace-modes.md) | `2C` | `workspace` | `done` | Kontrak perilaku nyata 4 Workspace Modes (Freeform -> Atlas -> Studio -> Study), impact preview, serta pemisahan Vault Storage Selector dari Mode. |
<!-- GENERATED:END:FEATURE_STATUS_TABLE -->
