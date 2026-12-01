---
title: Self-Directed Learning Rigor, Spaced Repetition (Scope C) & Epistemic Templates
status: partial
updated: 2026-11-24
summary: Perangkat belajar otodidak & ketajaman epistemik non-blocking (Quick Recall, Vitality Decay Scope C, Active Slots, MVP Path, Re-Entry, Rabbit-Hole, 6 Epistemic Templates, & Wikipedia Importer) pada Fase 5 (5B SHIPPED v0.5.1, 5C SHIPPED v0.5.2, 5H–5I menyusul).
domain: workspace
phases: ["5B", "5C", "5H", "5I", "6C"]
depends_on: ["docs/2-specs/study-mode.md", "docs/2-specs/sidra-config.md", "docs/2-specs/templates-and-i18n.md"]
code:
  - src/global/utils/noteTemplateBuilder.ts
  - src/domains/editor/components/AtlasSourceTierSelector.tsx
  - src/domains/editor/components/EditorModeContractBar.tsx
  - src/domains/workspace/shared/utils/workspaceModeContracts.ts
  - src/domains/workspace/shared/utils/spacedRepetitionEngine.ts
  - src/domains/workspace/components/StudyQuickRecallPanel.tsx
  - src/domains/workspace/components/WorkspaceWebClipperCard.tsx
  - src/domains/workspace/shared/stores/useAcademyTreeStore.ts
  - src/domains/vault/shared/api/SidraAssetsDB.ts
  - src/domains/vault/shared/api/WebAndWikipediaImporter.ts
  - src/domains/vault/shared/api/ImportExportService.ts
tests:
  - src/domains/editor/__tests__/Fase5BEpistemicTemplatesAndSourceTier.test.tsx
  - src/domains/workspace/__tests__/Fase5CSpacedRepetitionVitalityAndClipper.test.tsx
decisions:
  - "0024"
  - "0027"
  - "0031"
  - "0032"
---

# Self-Directed Learning Rigor & Epistemic Templates (`Fase 5B–5C, 5H–5I` · `v0.5.x`)

Melengkapi `Study` Mode & `Atlas` dengan retensi jangka panjang dan ketajaman epistemik di Scope C tanpa menyentuh berkas `.md` maupun membebani `Interface Profile: Minimal` ([ADR-0030](../3-architecture/decisions/0030-interface-profiles-compact-chrome-and-omnibar.md), [ADR-0031](../3-architecture/decisions/0031-multiformat-companion-annotations-and-self-directed-learning.md), [ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)).

### Acceptance Criteria

1. `AC-1`: Pemelajar dapat *self-enroll* ke `course` publik, menavigasi *Prerequisite Map* di `Canvas`, melacak `learner_progress`, serta memakai alur opsional *First Micro-Synthesis* tanpa mengubah repo pengajar.
2. `AC-2`: Kartu `Q :: A` dan `{{cloze}}` dibaca dari `.md`, sedangkan jadwal FSRS/SM-2 hidup eksklusif di Scope C (`SidraAssetsDB` `spaced_repetition_state`) dengan **nol mutasi `.md`**.
3. `AC-3`: Web Clipper & Wikipedia Importer menghasilkan Markdown bersih ber-YAML provenance (`source_url`, `retrieved_at`, `license: "CC BY-SA 4.0"`).
4. `AC-4`: Fitur belajar hanya tampil kontekstual di `Study` / panel review opsional, mematuhi `Minimal` & *3 Anti-Bloat Guardrails*.
5. `AC-5`: **Quick Recall & Vitality Decay (`ADR-0032`):** Sesi 30–90s (`Hazy|Clear|Crystal Clear`) memperbarui *Vitality* ($H_{\text{eff}}$: `Vibrant|Warm|Dormant|Cold`) lewat **fungsi pure TS teruji Vitest** di Scope C, nol mutasi `.md`, & tak pernah menghapus riwayat artefak.
6. `AC-6`: **Active Slots, MVP Path, Re-Entry & Scoped Rabbit-Hole:** Batas lunak 3 kursus aktif (`course_enrollments.slot_status` + *Parking Lot*); *MVP Path* filter `is_core: true`; *Re-Entry Ramp* muncul bila jeda `> 7 hari`; *Scoped Rabbit-Hole* (Hover Preview → append ke `.md` *Parking Lot*).
7. `AC-7`: **Opt-in I/O Nudge & Manual Feynman Self-Check:** Rasio 14 hari ($R_{IO}$) bersifat *opt-in*, hanya di `Study` Learner View, & bisa di-dismiss; *Manual Feynman* hanya mode tulis-lalu-bandingkan *side-by-side* tanpa AI mock pra-`v0.9.0`.
8. `AC-8`: **6 Epistemic `.md` Templates & `source_tier`:** *Assumption Ledger*, *Field Notes*, *Struggle Log*, *Trade-Off Matrix*, *Anti-Pattern Vault*, *Source Provenance* berjalan via `.sidra/templates/*.md` + field soft `source_tier` (`primary|practitioner|secondary`) di `Atlas` (bukan 6 CRUD engine), berlabel manusiawi `en`/`id` + `<HelpHint />`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menulis interval review/Vitality ke `.md`, membocorkan guardrail belajar ke `Freeform`/`Atlas`/`Studio`, mem-block penulisan `.md` lewat `Active Slots`/`I/O Nudge`, membangun 6 CRUD terpisah, atau memalsukan feedback AI *Feynman* sebelum `v0.9.0`.

### Code Anchors
- `src/domains/workspace/shared/stores/useAcademyTreeStore.ts` — Unit & prasyarat `Study` Mode.
- `src/domains/vault/shared/api/{SidraAssetsDB,ImportExportService}.ts` — Scope C `spaced_repetition_state` + Web/Wikipedia Importer.
