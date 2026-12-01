---
title: Skema Data, SQL Baseline, 4-Scope Storage & Keamanan Sidra
status: partial
updated: 2026-11-24
summary: Baseline SQL v0.0.0, migrasi Fase 4A/5E/5G (Hierarchy Publishing & Epistemic Achievements), RLS simetris, createSignedUrl, dan isolasi 4-Scope.
depends_on: ["0026", "0027", "0031", "0032", "0033", "0034"]
---

# Skema Data, Migrasi SQL & Keamanan

Sidra memisahkan kedaulatan plaintext lokal (`.md` + `.sidra/`) dari lapisan sinkronisasi cloud Postgres yang dijaga Row-Level Security (RLS) dan penyimpanan bucket privat.

### Baseline SQL (`v0.0.0`) & Aturan Migrasi Kronologis

- **Baseline Beku:** [`supabase/migrations/00000000000000_sidra_v0_baseline.sql`](../../supabase/migrations/00000000000000_sidra_v0_baseline.sql) memuat 21 tabel inti (`profiles`, `user_vaults`, `user_api_keys`, `vault_history`, `vault_backups`, `user_settings`, `user_roles`, `vault_members`, `notes`, `note_revisions`, `note_links`, `audit_logs`, `username_redirects`, `vault_branches`, `vcs_*`, `platform_settings`, `partner_invitations`, `share_links`) dan `can_access_resource(...)`.
- **Arsip Read-Only:** `_archive/docs/v1/supabase-migrations/` & `_archive/drizzle/` dilarang diubah.
- **Aturan Migrasi Baru (Wajib):**
  1. Jangan pernah mengedit `00000000000000_sidra_v0_baseline.sql`.
  2. Seluruh perubahan skema pasca-`v0.0.0` (dimulai **Fase 4A `v0.4.x`**) wajib dibuat sebagai berkas baru berformat kronologis `YYYYMMDDHHMMSS_<nama>.sql` di `supabase/migrations/`.
  3. Setiap tabel, view, atau fungsi baru wajib menyertakan `GRANT` eksplisit ke `authenticated` dan `service_role` serta kebijakan RLS yang simetris dengan `policyEngine.ts`.

### Peta Migrasi `Fase 4A` ([`20261123080000_fase_4a_honest_social_and_evidence_gated_mastery.sql`](../../supabase/migrations/20261123080000_fase_4a_honest_social_and_evidence_gated_mastery.sql) · `v0.4.4`) & Pembekuan `user_api_keys`

| Objek DB Fase 4A | Kolom, Constraint & RLS Kunci ([ADR-0027](decisions/0027-honest-profile-explore-and-study-lms-entity-ontology.md), [ADR-0032](decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)) |
| :--- | :--- |
| `published_works` | `vault_id`, `root_note_id`, `public_format`, `topic`, `visibility`, `license`, `allow_citation`, `allow_fork`, `version_number`, `content_sha256`, **`curriculum_source_work_id`** (FK opsional Proof-of-Work lineage); RLS read publik `public_listed`/`public_unlisted`. |
| `cross_vault_citations` | `source_work_id` → `target_work_id`, `relation_type` (`cites\|supports\|refutes\|extends`), `context_excerpt`. |
| `course_enrollments` | `(user_id, course_work_id)`, **`slot_status`** (`active\|parked\|completed`), **`last_active_at`**; RLS private-by-default milik `auth.uid()`. |
| `learner_progress` | `(user_id, course_work_id, unit_slug)`, `mastery_tier` (`explored\|synthesized\|applied`), `artifact_work_id`, `verification_source` (`self_directed_artifact\|instructor_verified`), `last_reinforced_at`. **Hard SQL `CHECK (mastery_tier <> 'applied' OR artifact_work_id IS NOT NULL)`**; RLS **Author-only** untuk mutasi `instructor_verified`; status **`mentor` hanya via read-only view `learner_mentor_status`** (`vault_forks`, sitasi masuk, atau `Courses Taught`). |
| `work_sparks` | `user_id`, `work_id`, **`spark_intent`** (`clear_explanation\|novel_connection\|alternative_perspective\|resource_tip`), opsional `target_note_slug` & `note_excerpt`, **`UNIQUE (user_id, work_id, spark_intent)`**; mutasi RLS milik `auth.uid()`. |
| `vault_forks` & `user_follows` | `vault_forks`: `source_work_id`, `forked_vault_id`, **`fork_mode`** (`full\|selective\|remix`), **`upstream_version_number`**; `user_follows` milik `auth.uid()`. |
| `profiles` | Kolom nyata `affiliation`, `orcid_id`, `headline`. |

- **Pembekuan `user_api_keys`:** Tabel tersedia di baseline SQL, namun UI `API Keys` dibekukan hingga External REST/MCP API pada **Fase 6B (`v0.7.0`)**. BYO-AI Keys (**Fase 7A `v0.9.0`**) terpisah dari PAT.

### Jadwal Migrasi Kronologis Lanjutan (`Fase 5E & 5G` — Planned)
- **`5E` (`20261124090000_hierarchical_publishing.sql`, `ADR-0033`):** Tambah `local_node_id`, `node_type` (`folder|file|media|pdf`), `parent_note_id`, `parent_local_id`, `depth` + unique index `(vault_id, local_node_id)` pada `public.notes`; tambah `work_scope` (`vault|folder|note`) pada `public.published_works`; RPC `SECURITY INVOKER` `set_note_subtree_status`.
- **`5G` (`20261124120000_epistemic_achievements_and_badges.sql`, `ADR-0034`):** Tambah `profiles.show_achievements_publicly`, tabel `user_achievements` & `user_profile_flairs` (zero client `INSERT`/`DELETE`), serta RPC `SECURITY DEFINER` `evaluate_user_achievements`.
- **`5H` (`20261124150000_notion_history_attribution_and_share_polish.sql`):** Tabel `public.note_revisions` (`author_type`, `author_label`, `change_summary`, `diff_stats`, RLS + `GRANT`), atribusi aditif di `vcs_commits`, & `site_config` JSONB di `published_works`.

### Private Storage Buckets & Isolasi 4-Scope Lokal

- **Private Buckets (`vault-media`, `avatars`):** Unggahan media wajib di `<user_uuid>/...` dan diakses eksklusif via **`createSignedUrl`** (**DILARANG** `getPublicUrl` untuk aset privat).
- **Isolasi 4-Scope Klien (`ADR-0026`):**
  1. **Scope A (User & Device Prefs):** Tema, `--sidra-*`, font, a11y, hotkeys, `chrome`, `locale` (`en|id`), `settingsTier`, `interfaceProfile` di `SidraConfigDB` + `user_settings` (**tidak ikut ter-fork**).
  2. **Scope B (Vault Manifest `.sidra/config.json` v4):** Kontrak vault portabel (`mode`, `canvas_defaults`, `views_defaults`, `schema`, `study_rules`, `recommended_extensions`).
  3. **Scope C (Volatile & Runtime State):** `.sidra/workspace-state.json`, `.sidra/mindmap-layout.json`, serta `SidraAssetsDB` (`plugin_kv`, `derived_media_index` Fase 5A, `spaced_repetition_state` & telemetri lokal Vitality / I-O Fase 5C/5E — **nol mutasi `.md`**).
  4. **Prefix Storage Browser (`storageKeyMigrator.ts`):** `SidraConfigDB`, `SidraAssetsDB`, prefix `sidra-*` / `sidra_release_stage_override`.
