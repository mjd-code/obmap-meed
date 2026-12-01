---
title: Study Mode — Author Curriculum & Learner LMS (formerly Academy)
status: done
updated: 2026-11-23
summary: Mode Study (Priority #4) memisahkan tegas Author View (kurikulum & conditioning rules) vs Learner View (sequential gate, checkpoint kuis, KMR, & learner_progress terpisah dari .md kursus).
domain: workspace
phases: ["2D"]
code:
  - src/domains/workspace/shared/utils/academyVaultParser.ts
  - src/domains/workspace/shared/stores/useAcademyTreeStore.ts
  - src/domains/workspace/components/AcademyCompetenceTreePanel.tsx
  - src/domains/workspace/components/AcademyNodeInspectorCard.tsx
  - src/domains/workspace/components/AcademyEditorStudyDock.tsx
  - src/domains/vault/shared/api/SidraAssetsDB.ts
  - src/domains/vault/shared/utils/academyTwoSemesterCurriculumSeed.ts
  - src/domains/settings/components/SettingsDeepExplorerConfigSection.tsx
  - src/domains/community/components/ScholarProfileView.tsx
tests:
  - src/domains/workspace/__tests__/Wave3DeepExplorerAndStudio.test.tsx
  - src/domains/community/__tests__/Wave4ExploreAndScholarProfile.test.tsx
  - src/domains/workspace/__tests__/Stage02V010MainAppConsolidation.test.tsx
  - src/domains/settings/__tests__/LiveEnginesAndIdealVaultsV011.test.tsx
decisions:
  - "0017"
  - "0024"
  - "0027"
  - "0032"
---

# `Study` Mode — Author Curriculum & Learner LMS

Mode **`Study`** *(Priority #4; `Public Format` **`course`**)* memisahkan **`Author View`** (susun pohon kompetensi & `study_rules`, tak pernah terkunci gate) vs **`Learner View`** (`locked → available → in_progress → submitted → mastered`, KMR tugas, progres terisolasi di `learner_progress` Scope C tanpa memutasi `.md` kursus; [ADR-0024](../3-architecture/decisions/0024-behavioral-workspace-mode-contracts-and-priority-order.md)).

- **Jadwal Fase 4–5 ([ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)):** Persistensi SQL `course_enrollments` (`slot_status`) & *Evidence-Gated* `learner_progress` di [data-and-security.md](../3-architecture/data-and-security.md); perangkat belajar non-blocking di [learning-tools.md](learning-tools.md).

### Acceptance Criteria

1. `AC-1`: Node `locked` pada `Learner View` terbuka menjadi `available` hanya setelah seluruh `prerequisites[]` berstatus `mastered` pada `learner_progress`.
2. `AC-2`: `Author View` selalu memiliki akses sunting penuh tanpa *Prerequisite Gate*, dan progres Learner tak pernah memutasi `.md` kursus asli.
3. `AC-3`: Aturan pedagogis (`conditioning_mode`, `max_files_per_submission`, `auto_collapse_locked_branches`, `zen_focus_mode`) dibaca tunggal dari `.sidra/config.json` v4 (tanpa `lms-policy.json`).
4. `AC-4`: Murid di `Learner View` dapat membuat sub-node tugas tervalidasi dan mengirimkannya lewat KMR.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menghitung `LMS Mastery` profil dari frontmatter author sendiri, mengizinkan self-claim `applied`/`mentor` tanpa bukti, atau menjadikan *Active Curriculum Slots* hard lock yang memblokir `.md` lokal.

### Code Anchors
- `src/domains/workspace/shared/{utils/academyVaultParser,stores/useAcademyTreeStore}.ts` & `Academy*` — Parser, `Author`/`Learner` split, & dock evaluasi.
- `src/domains/vault/shared/api/SidraAssetsDB.ts` & `ScholarProfileView.tsx` — Isolasi `learner_progress` & `Courses Taught` vs `My Learning`.
