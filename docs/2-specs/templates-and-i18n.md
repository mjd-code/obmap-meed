---
title: Unified Templates (2-Level), 100% EN/ID i18n & HelpHint UX
status: partial
updated: 2026-11-24
summary: Sistem template 2-level, kamus i18n EN/ID per-domain (~2.000+ kunci) dengan 100% cakupan UI + HardcodedUiStringGuard, pembersihan istilah pensiun, & HelpHint (2B, 3A, 5F).
domain: workspace
phases: ["2B", "3A", "5F"]
code:
  - src/global/utils/noteTemplateBuilder.ts
  - src/domains/editor/shared/utils/noteTemplateBuilder.ts
  - src/global/i18n/en.ts
  - src/global/i18n/id.ts
  - src/global/i18n/index.ts
  - src/global/components/HelpHint.tsx
  - src/domains/settings/components/SettingsNoteTemplatesPanel.tsx
  - src/domains/dashboard/shared/utils/presetVaultStarterMeta.ts
  - src/domains/dashboard/shared/utils/presetVaultSeeder.ts
  - src/domains/vault/shared/utils/idealWorkingVaultsBlueprint.ts
  - src/domains/vault/shared/utils/idealWorkingVaultsMeta.ts
  - src/domains/vault/shared/utils/academyTwoSemesterCurriculumSeed.ts
tests:
  - src/domains/editor/__tests__/UiStep04To06Verification.test.tsx
  - src/domains/editor/__tests__/Wave3ACompactChromeI18nOmnibar.test.tsx
  - src/domains/editor/__tests__/Fase5BEpistemicTemplatesAndSourceTier.test.tsx
  - src/domains/dashboard/__tests__/UnifiedProfileDashboardHub.test.tsx
decisions:
  - "0028"
  - "0032"
  - "0033"
---

# Unified 2-Level Templates, English-First i18n (`en`/`id`) & `<HelpHint />`

Menyatukan **Level 1 Note Templates** (`.sidra/templates/*.md` + `{{title}}`/`{{date}}`/`{{mode}}` + `/template`; diperluas ke 6 Epistemic `.md` Templates di [learning-tools.md](learning-tools.md) sesuai [ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)), **Level 2 Vault Starters** (lazy-loaded per 4 Mode), **English-first i18n (`en`/`id`)**, dan **`<HelpHint />`** bahasa manusiawi ([ADR-0028](../3-architecture/decisions/0028-progressive-ux-english-first-i18n-helphint-and-templates.md)).

### Acceptance Criteria

1. `AC-1`: Pembuatan catatan dari `.sidra/templates/<name>.md` menginterpolasi `{{title}}`, `{{date}}`, dan `{{mode}}` ke YAML dan body Markdown secara utuh.
2. `AC-2`: Teks starter vault besar dimuat *on-demand* via dynamic `import()` dan tidak membebani entry chunk.
3. `AC-3`: Kamus `en` dan `id` dipecah per domain dengan paritas kunci 100% tervalidasi `tsc --noEmit` & switch instan tanpa reload.
4. `AC-4`: Kontrol konseptual memiliki `<HelpHint />` aksesibel (klik + `Tab`/`Enter`/`Esc`) berbahasa sehari-hari yang jelas.
5. `AC-5`: **100% Cakupan UI i18n & Sapu Istilah Pensiun (`5F`):** Seluruh file UI `.tsx` memakai `useTranslation`, bebas istilah `Lens`/`Academy`/`Deep Explorer`/`Customize this surface`, dan dijaga `HardcodedUiStringGuard.test.ts`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** mencampur string hardcoded ID/EN di UI baru, mengimpor starter besar secara statis di entry route, atau menaruh jargon teknis mentah tanpa `<HelpHint />` pada `Interface Profile: Minimal`.

### Code Anchors
- `src/domains/editor/shared/utils/noteTemplateBuilder.ts` & `SettingsNoteTemplatesPanel.tsx` — Mesin Level 1 Note Template.
- `src/domains/dashboard/shared/utils/presetVaultSeeder.ts` & `idealWorkingVaultsMeta.ts` — Starter 4 Mode & chunk lazy.
- `src/global/{i18n/en.ts,i18n/id.ts,i18n/index.ts,components/HelpHint.tsx}` — Kamus bertipe ketat & micro-help aksesibel.
