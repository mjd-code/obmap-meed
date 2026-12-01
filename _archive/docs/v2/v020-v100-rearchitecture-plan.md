---
title: Blueprint Re-Arsitektur Sidra v0.2.0 -> v1.1.0+ (Fase 1–7)
status: partial
updated: 2026-11-23
summary: Rencana teknis Fase 1-7 mencakup 4-Scope Manifest v4, Modes, Docs v2.1, SQL Fase 4 Evidence-Gated Mastery, Fase 5 Media/Learning Rigor, Fase 6 Commercial GA/Local AI/API, dan Fase 7.
depends_on: ["docs/1-product/product.md", "docs/3-architecture/data-and-security.md", "0032"]
---

# Blueprint Re-Arsitektur Sidra (`Fase 1–7` · `v0.2.0` → `v1.1.0+`)

Kontrak rekayasa di balik [Master Roadmap](../1-product/roadmap.md), berlandaskan [ADR-0023](decisions/0023-five-layer-orthogonal-taxonomy-and-lens-retirement.md)–[ADR-0032](decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md) (riwayat lengkap di [CHANGELOG](../changelog/CHANGELOG.md)).

## 1. Fondasi Terpasang: `Fase 1–3` (`1A–3C` · `v0.1.8` → `v0.4.0`) & Docs v2.1 (`v0.4.1`–`v0.4.x`)
- **Fase 1 (`1A–1D` · `v0.1.8`–`v0.2.0`):** Entry `< 350 KB`, 100% domain tests, `.tsx <= 300` LOC, siklus `<= 4`, Honest UI Purge (`ADR-0027`), & **4-Scope Config v4** (`ADR-0026`):
  - **Scope A (`UserPreferencesStore`):** Tema, `--sidra-*`, font, a11y, hotkeys, `chrome`, `locale` (`en|id`), `settingsTier`, `interfaceProfile` (aman dari Fork).
  - **Scope B (`.sidra/config.json` v4 Zod strict):** `meta`, `mode` (`freeform|atlas|studio|study`), `canvas_defaults`, `views_defaults`, `schema` (`templates_dir`, `epistemic_stages: ["seedling","budding","evergreen"]`), `study_rules` (`conditioning_mode`, `max_files_per_submission`), `recommended_extensions`.
  - **Scope C:** `.sidra/workspace-state.json`, `.sidra/mindmap-layout.json`, `SidraAssetsDB` (`plugin_kv`, `derived_media_index`, `spaced_repetition_state`).
  - **Scope D:** Postgres RLS (`visibility`, `vault_members`, `published_works`, `share_links`).
- **Fase 2 (`2A–2D` · `v0.2.1`–`v0.3.0`):** Unified `Canvas` + `Explorer Views`, 2-Level Templates, 4 Behavioral Modes (`Freeform→Study`), & `Author` vs `Learner View` (`learner_progress` Scope C).
- **Fase 3 (`3A–3C` · `v0.3.2`–`v0.4.0`):** Typed `en`/`id`, `<HelpHint />`, Compact Chrome, Hover Preview, Omnibar `Ctrl/Cmd+K`, Progressive Settings + `Interface Profile` (`Custom`), & `< 65 KB` Live Sandbox + 5-Persona Onboarding (`< 90s`).
- **Docs v2.1 & Sistem Pengkodean (`v0.4.1`–`v0.4.x`):** Smart Compaction, generated [`graph.json`](../_generated/graph.json), `ADR-0032`, & standar kode tunggal `Fase 0–7` (`<Angka><Huruf>`) tervalidasi `docs:check`.

## 2. `Fase 4` (`4A–4D` · `v0.4.x` → `v0.5.0`): SQL Sosial Jujur, Evidence-Gated Mastery & Upstream Sync
Migrasi kronologis **`4A`** (`supabase/migrations/YYYYMMDDHHMMSS_*.sql` + `GRANT` + RLS simetris `policyEngine.ts`, detail di [data-and-security.md](data-and-security.md)):

| Tabel / Kolom | Kontrak & Integritas (`ADR-0027`, `ADR-0031`, `ADR-0032`) |
| :--- | :--- |
| `published_works` | Versi abadi (`version_number`, `content_sha256`, `?v=N`) + **`curriculum_source_work_id`** (Proof-of-Work lineage). |
| `cross_vault_citations` | `relation_type` (`cites\|supports\|refutes\|extends`) + `context_excerpt`. |
| `course_enrollments` | **`slot_status`** (`active\|parked\|completed`) & **`last_active_at`**, RLS milik `auth.uid()`. |
| `learner_progress` | `mastery_tier` (`explored\|synthesized\|applied`), `artifact_work_id`, `verification_source` (`self_directed_artifact\|instructor_verified`), `last_reinforced_at`. **SQL `CHECK (mastery_tier <> 'applied' OR artifact_work_id IS NOT NULL)`**; Author-only RLS untuk `instructor_verified`; **`mentor` read-only view `learner_mentor_status`**. |
| `work_sparks` | **`spark_intent`** (`clear_explanation\|novel_connection\|alternative_perspective\|resource_tip` — tanpa `"Lens"`), `target_note_slug`, `note_excerpt`, & `UNIQUE (user_id, work_id, spark_intent)`. |
| `vault_forks` & `user_follows` | **`fork_mode`** (`full\|selective\|remix`) & **`upstream_version_number`** untuk Non-Destructive Upstream Sync (`4D`) via `vcsDiffEngine.ts`. |
| `profiles` | `affiliation`, `orcid_id`, `headline`. |

- **Discovery, Sparks & Upstream Sync (`4B`–`4D`):** **Topic Hub** (`topic:<slug>`), **1-Click Cite** (Sidra/APA/MLA/Chicago/BibTeX), `PublicReader` TOC + Mini-Graph (`4B`), *Contextual Sparks* + *Proof-of-Work Lineage* + *Skill Constellation* (`4C`), & *Scoped Fork / Upstream Sync* (`4D`).

## 3. `Fase 5` (`5A–5E` · `v0.5.x`): Media 4-Lapis & Self-Directed Learning Rigor
- **`5A` — Media 4-Lapis ([`media-and-annotations.md`](../2-specs/media-and-annotations.md)):** File asli utuh (`vault-media` `<user_uuid>/...` via `createSignedUrl`), *Companion `.md` Note* ber-deep anchor (`#page=`, CFI, `#t=`, `#xywh=`), `derived_media_index` Scope C, & lazy viewers (`< 350 KB` entry).
- **`5B`–`5E` — Learning Rigor ([`learning-tools.md`](../2-specs/learning-tools.md), `ADR-0032`):**
  - **`5B`:** 6 Official Epistemic `.md` Templates (*Assumption Ledger*, *Field Notes*, *Struggle Log*, *Trade-Off Matrix*, *Anti-Pattern Vault*, *Source Provenance*) + soft `source_tier` (`primary|practitioner|secondary`) di `Atlas` Inspector.
  - **`5C`:** Spaced Repetition (`Q::A`/`{{cloze}}`), **Quick Recall** (30–90s `Hazy|Clear|Crystal Clear`), **Vitality Decay** ($H_{\text{eff}}$ pure TS teruji Vitest di Scope C, nol mutasi `.md`), Web Clipper, & Wikipedia `CC BY-SA` Importer.
  - **`5D`:** *Self-enroll*, *Prerequisite Map* `Canvas`, non-blocking **Active Slots** (soft 3 + Parking Lot), **MVP Path** (`is_core: true`), **Re-Entry Ramp** (`> 7d`), **Scoped Rabbit-Hole** (Hover Preview → `.md` Parking Lot), & opsional *First Micro-Synthesis*.
  - **`5E` (`OPTIONAL`):** Opt-in 14d I/O Nudge ($R_{IO}$) khusus `Study` Learner View & *Manual Feynman Self-Check* (*write-then-compare*, nol mock AI).

## 4. `Fase 6` (`6A–6F` · `v0.6.0` → `v1.0.0`) & `Fase 7` (`7A–7B` · `v1.1.0+`)
- **`6A` (`v0.6.0`):** Dynamic Billing DB (`/admin`, Xendit/Midtrans→Stripe) + Teamspaces + Admin-Locked Manifest + Yjs CRDT.
- **`6B` (`v0.7.0`):** Local AI (`Ollama`/`WebLLM`/`BYOK`), Local RAG/Whisper/OCR, Zotero `.bib`/`@citekey`, & 3 persona AI (`Feynman Coach`, `Stress-Test Challenger`, `Serendipity Analogist`, [`ai.md`](../2-specs/ai.md)).
- **`6C` (`v0.8.0`):** External REST/MCP API (`sidra_pat_`) & Verified Extension Directory.
- **`6D` (`v0.9.x`) & `6E` (`OPTIONAL`):** `60 FPS` (2k node), entry `< 250 KB`, LCP `< 2s`, WCAG 2.2 AA, audit keamanan (`6D`), plus *Energy/Time Queue* & *Concept Pruning* (`6E`).
- **`6F` (`v1.0.0`) & `7A–7B` (`v1.1.0+`, `OPTIONAL`):** Public Commercial GA `v1.0.0` (`22/22` specs `done`, open export penuh), diikuti `7A` *Async Learning Pods* & `7B` *Open Questions / Epistemic Threads*. Lihat dependensi teknis di [Master Roadmap](../1-product/roadmap.md).
