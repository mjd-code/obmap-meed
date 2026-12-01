---
title: "ADR-0032: Epistemic Rigor, Evidence-Gated Mastery, Contextual Sparks & Upstream Sync"
status: planned
updated: 2026-11-23
summary: Adopsi selektif lapisan ketajaman epistemik, Evidence-Gated Mastery SQL/RLS, Contextual Sparks (spark_intent), Scoped Upstream Sync, Vitality Scope C, dan 6 template .md.
depends_on: ["0023", "0024", "0026", "0027", "0029", "0030", "0031"]
---

# ADR-0032: Epistemic Rigor, Evidence-Gated Mastery & Upstream Sync

- **Status:** Accepted / Planned for Fase 4 (`v0.4.x`–`v0.5.0`), Fase 5 (`v0.5.x`), Fase 6B (`v0.7.0`), & Fase 7 (`v1.1.0+`)
- **Tanggal:** 2026-11-23

### Konteks Masalah
Sidra membutuhkan kedalaman epistemik, bukti karya jujur (*Proof-of-Work*), retensi tanpa *toxic streak*, dan sinkronisasi fork yang aman—namun tanpa merusak Konstitusi 5-Lapis (`ADR-0023`), 5 Persona, 4-Scope Config (`ADR-0026`), maupun `Interface Profile: Minimal` (`ADR-0030`).

### Keputusan yang Diambil
1. **Pemisahan Ontologi (`One Word = One Concept`):** `epistemic_stages` (`seedling|budding|evergreen`, Scope B kematangan catatan) **terpisah tegas** dari `mastery_tier` (`explored|synthesized|applied` di Scope C/D `learner_progress`, plus `mentor` computed read-only).
2. **Evidence-Gated Mastery SQL/RLS (Fase 4A · `v0.4.x`):** `learner_progress` mengunci `CHECK (mastery_tier <> 'applied' OR artifact_work_id IS NOT NULL)`; `verification_source` membedakan `self_directed_artifact` vs `instructor_verified` (**Author-only RLS**); `mentor` hanya dihitung read-only via SQL view (`learner_mentor_status`: dari `vault_forks`, sitasi masuk, atau `Courses Taught`). `published_works` menambah `curriculum_source_work_id`.
3. **Contextual Sparks & Scoped Upstream Sync (Fase 4C–4D):** `work_sparks` memakai enum `spark_intent` (`clear_explanation|novel_connection|alternative_perspective|resource_tip` — **dilarang istilah `"Lens"`**) + `target_note_slug`/`note_excerpt` + `UNIQUE (user_id, work_id, spark_intent)`. `vault_forks` menyimpan `fork_mode` (`full|selective|remix`) & `upstream_version_number`; Non-Destructive Upstream Sync memakai `vcsDiffEngine.ts` (diff per-node, *restore point*, *Detach*, nol timpa catatan lokal atau Scope A).
4. **Learning Rigor Scope C (`SidraAssetsDB`, nol mutasi `.md` · Fase 5C–5E):** *Quick Recall* (30–90s `Hazy|Clear|Crystal Clear`), *Vitality Decay* ($H_{\text{eff}}$ pure TS teruji Vitest, tak pernah menghapus riwayat artefak), *Active Slots* (soft 3 + Parking Lot via `course_enrollments.slot_status`), *MVP Path* (`is_core: true`), *Re-Entry Ramp* (default jeda `> 7` hari), *Scoped Rabbit-Hole* (Hover Preview → append ke `.md` Parking Lot), & opt-in 14d I/O Nudge ($R_{IO} = I/(O+1.0)$). **Wajib non-blocking & hanya di `Study` Learner View** (nol kebocoran ke `Freeform`/`Atlas`/`Studio`).
5. **Template-First & Plain-Language (Fase 5B):** 6 Epistemic `.md` Templates (*Assumption Ledger*, *Field Notes*, *Struggle Log*, *Trade-Off Matrix*, *Anti-Pattern Vault*, *Source Provenance*) + soft `source_tier` di `Atlas` (bukan 6 CRUD engine terpisah), UI manusiawi (`en`/`id` + `<HelpHint />`), dan aman bagi `Minimal`.
6. **Negative Scope Ledger:** Tolak penyempitan 1-persona, tolak 3-entitas Data Layer kaku (`Source Note`/`Synthesis Card`/`Curriculum Node`), kunci *Feynman* `5E` (`v0.5.x`) ke manual *write-then-compare* (nol mock AI), tunda AI *Feynman Coach/Stress-Test/Serendipity* ke `6B` (`v0.7.0`), serta tunda *Async Pods* & *Open Questions* ke `Fase 7` (`v1.1.0+`).

### Konsekuensi & Verifikasi
- Menambah kedalaman epistemik dan akuntabilitas bukti tanpa *feature bloat*, diverifikasi lewat SQL constraints/RLS Fase 4, pure unit test *Vitality*, serta gate `docs:check` (`ADR-0029`).
