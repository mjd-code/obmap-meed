---
title: Honest Epistemic Achievements, Community Trophies & Topic Flairs (Fase 5G)
status: planned
updated: 2026-11-24
summary: Penghargaan epistemik anti-vanity ala GitHub-Reddit (12 tiered Achievement Badges, Community Trophies, Earned Topic Flairs, Provenance Modal, RPC server, & opt-in privacy) pada Fase 5G (v0.5.9).
domain: community
phases: ["5G"]
depends_on: ["docs/2-specs/profile.md", "docs/2-specs/explore.md", "docs/2-specs/share-access-versions.md"]
code: []
tests:
  - "none: scheduled for Fase 5G (v0.5.9)"
decisions:
  - "0027"
  - "0032"
  - "0034"
---

# Epistemic Achievements, Community Trophies & Topic Flairs (`Fase 5G`)

Sistem rekognisi kontribusi pengetahuan tanpa pola adiktif (*anti-vanity*, *zero toxic daily streak*, `ADR-0032`, `ADR-0034`).

### Katalog 5 Keluarga Penghargaan (100% Berbasis Tabel DB Nyata)

1. **Knowledge Architecture (`Achievement Badge`):** *Cartographer* (Atlas/Vault ≥ 3 folder & ≥ 10 catatan), *Chronicler* (`Published Release` `v2+`), *Open Steward* (`vault_forks` unik, `forked_by <> author_id`).
2. **Epistemic Synthesis (`Achievement Badge`):** *Cross-Pollinator* (sitasi `cites/supports/extends` ke penulis lain), *Anchor Source* (penulis berbeda menyitasi), *Dialectic Thinker* (`refutes`/`alternative_perspective` yang mendapat Spark/sitasi).
3. **Community Clarity (`Achievement Badge`):** *Lucid Explainer* (`clear_explanation`), *Bridge Builder* (`novel_connection`), *Perspective Shifter* (`alternative_perspective`), *Field Guide* (`resource_tip` via `work_sparks` dengan `ws.user_id <> pw.author_id`).
4. **Proof-of-Work & Stewardship (`Achievement Badge`):** *Proof-of-Work Builder* (`applied` + `artifact_work_id`), *Curriculum Architect* (`course` publik + `learner_mentor_status`), *Knowledge Reviewer* (`Change Proposal`/KMR `merged`).
5. **Community Trophies & Topic Flairs:** Trophies 1-kali (*Founding Scholar*, *Verified Academic* ORCID); **Topic Flairs** (`user_profile_flairs`, `topic:<slug>` maks 1 aktif di samping `@handle`).

### Data, Privasi & Progres Privat
- `user_achievements` (tier 1–4 *Bronze→Evergreen*, `pinned_order` 1–6) & `user_profile_flairs` hanya diisi RPC `SECURITY DEFINER` `evaluate_user_achievements(p_user_id)`; klien hanya boleh mengubah `is_visible`, `pinned_order`, `is_active`, & `profiles.show_achievements_publicly` (`personal_profile#achievements-showcase`).
- Progres belajar privat (`learner_progress`, Scope C) tampil eksklusif sebagai **`Private Study Milestones`** di tab `My Learning` (*Owner-Only*).

### Acceptance Criteria

1. `AC-1`: SQL RLS menolak `INSERT`/`DELETE` klien ke `user_achievements` & `user_profile_flairs`; trigger memblokir mutasi `tier`/`evidence_refs`.
2. `AC-2`: `evaluate_user_achievements(p_user_id)` hanya menghitung data `public_listed` dan `author_id <> actor_id` (*anti-self-farming*).
3. `AC-3`: Header `Public Profile` (`ScholarIdentityHeader`) menampilkan ≤ 6 pinned badges + ≤ 1 Topic Flair saat `show_achievements_publicly = true`.
4. `AC-4`: Klik medali membuka `AchievementProvenanceModal` berisi progres tier & tautan karya/sitasi/KMR pembuka.
5. `AC-5`: Owner mengatur pin/visibilitas global & per-badge lewat `personal_profile#achievements-showcase` & tab `Network`.
6. `AC-6`: Nol toxic streak, nol engagement karma, & nol kebocoran `learner_progress` / Scope C ke publik.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menghitung badge di klien (`localStorage`/Zustand), membuka celah self-spark/self-cite, atau mencampur `Private Study Milestone` ke trofi publik.

### Code Anchors *(Scheduled Fase 5G · `v0.5.9`)*
- `supabase/migrations/20261124120000_epistemic_achievements_and_badges.sql` — Skema, RLS, & RPC `evaluate_user_achievements`.
- `src/domains/community/shared/{utils/achievementCatalog.ts,api/AchievementService.ts}` & `components/{ScholarAchievementsStrip,AchievementProvenanceModal,ScholarTrophyShelfSection,OwnerPrivateMilestonesCard}.tsx`.
