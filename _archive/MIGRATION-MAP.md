---
title: Migration Map — Central Archive (_archive/) ke Struktur Aktif Sidra
status: done
updated: 2026-11-21
summary: Pemetaan 100% seluruh 75 berkas arsip v1, referensi prototipe beku, domain legacy public-reader, skrip wave Python, dan skema Drizzle ke struktur aktif Sidra.
---

# Migration Map: Central Archive (`_archive/`) → Struktur Aktif Sidra

Direktori [`_archive/`](README.md) menjadi arsip dingin sentral (L3) untuk seluruh artefak historis dan referensi beku.

### 1. Arsip Docs v1 & SQL v1 (`_archive/docs/v1/`)

Total berkas terarsip utuh tanpa modifikasi: **75 berkas** (68 dokumentasi v1 + 7 migrasi SQL).

| # | Berkas Arsip v1 (`_archive/docs/v1/...`) | Tujuan di Sidra (Docs v2 / SQL Baseline) |
| :---: | :--- | :--- |
| 1 | `_archive/docs/v1/00-meta/00-0-master-blueprint.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 2 | `_archive/docs/v1/00-meta/00-1-quovadis.md` | `docs/context.md` + `docs/1-product/roadmap.md` |
| 3 | `_archive/docs/v1/00-meta/00-2-quovadis.md` | `docs/context.md` + `docs/1-product/roadmap.md` |
| 4 | `_archive/docs/v1/00-meta/changelog.md` | `docs/changelog/changelog.jsonl` + `docs/changelog/CHANGELOG.md` |
| 5 | `_archive/docs/v1/00-meta/doc-conventions.md` | `docs/4-engineering/docs-rules.md` |
| 6 | `_archive/docs/v1/00-meta/glossary.md` | `docs/1-product/glossary.md` |
| 7 | `_archive/docs/v1/00-meta/status-legend.md` | `docs/4-engineering/docs-rules.md` |
| 8 | `_archive/docs/v1/01-visions/positioning.md` | `docs/1-product/product.md` |
| 9 | `_archive/docs/v1/01-visions/product-philosophy.md` | `docs/1-product/product.md` |
| 10 | `_archive/docs/v1/01-visions/use-case-pillars.md` | `docs/1-product/product.md` |
| 11 | `_archive/docs/v1/01-visions/vision-mission.md` | `docs/1-product/product.md` |
| 12 | `_archive/docs/v1/02-planning/README.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 13 | `_archive/docs/v1/02-planning/brd.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 14 | `_archive/docs/v1/02-planning/personas.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 15 | `_archive/docs/v1/02-planning/prd.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 16 | `_archive/docs/v1/02-planning/roadmap.md` | `docs/1-product/roadmap.md` |
| 17 | `_archive/docs/v1/02-planning/sow.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 18 | `_archive/docs/v1/02-planning/srs.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 19 | `_archive/docs/v1/02-planning/traceability-matrix.md` | `docs/1-product/product.md` + `docs/2-specs/*` |
| 20 | `_archive/docs/v1/02-planning/ui-ux-and-universal-design-system-plan.md` | `docs/2-specs/settings-hub.md` + `docs/2-specs/sdk-and-themes.md` |
| 21 | `_archive/docs/v1/02-planning/xmind-obsidian-visual-engine-plan.md` | `docs/2-specs/graph-engine.md` |
| 22 | `_archive/docs/v1/03-architecture/adr/ADR-0001-domain-driven-design-restructuring.md` | `docs/3-architecture/decisions/0001-*.md` |
| 23 | `_archive/docs/v1/03-architecture/adr/ADR-0002-codemirror-6-markdown-editor.md` | `docs/3-architecture/decisions/0002-*.md` |
| 24 | `_archive/docs/v1/03-architecture/adr/ADR-0003-deterministic-layout-solvers-vs-force.md` | `docs/3-architecture/decisions/0003-*.md` |
| 25 | `_archive/docs/v1/03-architecture/adr/ADR-0004-multi-strategy-storage-isolation.md` | `docs/3-architecture/decisions/0004-*.md` |
| 26 | `_archive/docs/v1/03-architecture/adr/ADR-0005-in-browser-vcs-for-markdown-collaboration.md` | `docs/3-architecture/decisions/0005-*.md` |
| 27 | `_archive/docs/v1/03-architecture/adr/ADR-0006-reactive-state-and-headless-controller-governance.md` | `docs/3-architecture/decisions/0006-*.md` |
| 28 | `_archive/docs/v1/03-architecture/adr/ADR-0007-community-domain-and-canonical-root-routing.md` | `docs/3-architecture/decisions/0007-*.md` |
| 29 | `_archive/docs/v1/03-architecture/adr/ADR-0008-dashboard-domain-and-derived-frontmatter-views.md` | `docs/3-architecture/decisions/0008-*.md` |
| 30 | `_archive/docs/v1/03-architecture/adr/ADR-0009-release-stage-gate-rbac-and-dynamic-billing.md` | `docs/3-architecture/decisions/0009-*.md` |
| 31 | `_archive/docs/v1/03-architecture/adr/ADR-0010-visibility-state-machine-licensing-and-citations.md` | `docs/3-architecture/decisions/0010-*.md` |
| 32 | `_archive/docs/v1/03-architecture/adr/ADR-0011-six-layer-cascading-config-and-unified-theme-engine.md` | `docs/3-architecture/decisions/0011-*.md` |
| 33 | `_archive/docs/v1/03-architecture/adr/ADR-0012-sandboxed-plugin-sdk-and-extension-points.md` | `docs/3-architecture/decisions/0012-*.md` |
| 34 | `_archive/docs/v1/03-architecture/adr/ADR-0013-brand-agnostic-infrastructure-and-dynamic-branding.md` | `docs/3-architecture/decisions/0013-*.md` |
| 35 | `_archive/docs/v1/03-architecture/adr/README.md` | `docs/3-architecture/overview.md` + `docs/3-architecture/decisions/*` |
| 36 | `_archive/docs/v1/03-architecture/collaboration-and-publishing.md` | `docs/2-specs/share-access-versions.md` |
| 37 | `_archive/docs/v1/03-architecture/data-and-storage.md` | `docs/3-architecture/data-and-security.md` + `docs/2-specs/sidra-config.md` |
| 38 | `_archive/docs/v1/03-architecture/domain-map.md` | `docs/3-architecture/overview.md` |
| 39 | `_archive/docs/v1/03-architecture/layout-engine.md` | `docs/2-specs/deep-explorer.md` + `docs/2-specs/graph-engine.md` |
| 40 | `_archive/docs/v1/03-architecture/repository-structure.md` | `docs/3-architecture/overview.md` |
| 41 | `_archive/docs/v1/03-architecture/system-overview.md` | `docs/3-architecture/overview.md` |
| 42 | `_archive/docs/v1/04-features/README.md` | `docs/2-specs/*.md` + `docs/_generated/features.json` |
| 43 | `_archive/docs/v1/04-features/feature-catalog.md` | `docs/2-specs/*.md` + `docs/_generated/features.json` |
| 44 | `_archive/docs/v1/05-engineering/coding-standards.md` | `docs/4-engineering/coding-rules.md` |
| 45 | `_archive/docs/v1/05-engineering/contribution-guide.md` | `docs/4-engineering/workflow.md` |
| 46 | `_archive/docs/v1/05-engineering/doc-drift-log.md` | `docs/context.md` |
| 47 | `_archive/docs/v1/05-engineering/repository-rules.md` | `docs/4-engineering/workflow.md` |
| 48 | `_archive/docs/v1/05-engineering/tech-debt-register.md` | `docs/context.md` |
| 49 | `_archive/docs/v1/05-engineering/testing-strategy.md` | `docs/4-engineering/testing.md` |
| 50 | `_archive/docs/v1/06-lms/lms-vision.md` | `docs/2-specs/academy.md` |
| 51 | `_archive/docs/v1/07-developers/README.md` | `docs/5-developers/*` + `docs/2-specs/sdk-and-themes.md` |
| 52 | `_archive/docs/v1/07-developers/extension-points-reference.md` | `docs/5-developers/*` + `docs/2-specs/sdk-and-themes.md` |
| 53 | `_archive/docs/v1/07-developers/plugin-sdk-quickstart.md` | `docs/5-developers/*` + `docs/2-specs/sdk-and-themes.md` |
| 54 | `_archive/docs/v1/07-developers/security-and-sandbox.md` | `docs/5-developers/*` + `docs/2-specs/sdk-and-themes.md` |
| 55 | `_archive/docs/v1/07-developers/theme-authoring-guide.md` | `docs/5-developers/*` + `docs/2-specs/sdk-and-themes.md` |
| 56 | `_archive/docs/v1/README.md` | `docs/README.md` + `docs/context.md` |
| 57 | `_archive/docs/v1/SUMMARY.md` | `docs/README.md` + `docs/context.md` |
| 58 | `_archive/docs/v1/_machine/changelog.jsonl` | `docs/changelog/changelog.jsonl` |
| 59 | `_archive/docs/v1/_machine/docs-index.json` | `docs/_generated/index.json` |
| 60 | `_archive/docs/v1/_machine/domains.json` | `docs/_generated/index.json` |
| 61 | `_archive/docs/v1/_machine/features.json` | `docs/_generated/features.json` |
| 62 | `_archive/docs/v1/_machine/repo-map.json` | `docs/_generated/index.json` |
| 63 | `_archive/docs/v1/_machine/requirements.json` | `docs/_generated/index.json` |
| 64 | `_archive/docs/v1/changelogs/2026-11.md` | `docs/changelog/changelog.jsonl` + `docs/changelog/CHANGELOG.md` |
| 65 | `_archive/docs/v1/changelogs/README.md` | `docs/changelog/changelog.jsonl` + `docs/changelog/CHANGELOG.md` |
| 66 | `_archive/docs/v1/changelogs/_template.md` | `docs/changelog/changelog.jsonl` + `docs/changelog/CHANGELOG.md` |
| 67 | `_archive/docs/v1/changelogs/archive-wave-1-to-3.md` | `docs/changelog/changelog.jsonl` + `docs/changelog/CHANGELOG.md` |
| 68 | `_archive/docs/v1/prompt-docs-v2-and-git-workflow.md` | `docs/4-engineering/workflow.md` + `docs/4-engineering/docs-rules.md` |
| 69 | `_archive/docs/v1/supabase-migrations/20251207180819_e7543200-4d7a-4415-b876-ec6ffb158cc0.sql` | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` + `docs/3-architecture/data-and-security.md` |
| 70 | `_archive/docs/v1/supabase-migrations/20251207183100_cd9323ad-684f-498a-8ca7-853e472c6083.sql` | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` + `docs/3-architecture/data-and-security.md` |
| 71 | `_archive/docs/v1/supabase-migrations/20260918120633_ad98b0f0-2227-46ea-99b2-5d569a098975.sql` | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` + `docs/3-architecture/data-and-security.md` |
| 72 | `_archive/docs/v1/supabase-migrations/20261031000000_v4_collaboration_and_publishing.sql` | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` + `docs/3-architecture/data-and-security.md` |
| 73 | `_archive/docs/v1/supabase-migrations/20261114000000_v4_1_step_01_1_and_01_2_schema_and_reserved_slugs.sql` | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` + `docs/3-architecture/data-and-security.md` |
| 74 | `_archive/docs/v1/supabase-migrations/20261114010000_v4_2_step_01_3_to_01_4_stage_gate_and_policy_engine.sql` | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` + `docs/3-architecture/data-and-security.md` |
| 75 | `_archive/docs/v1/supabase-migrations/20261116140000_harden_security_wave1.sql` | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` + `docs/3-architecture/data-and-security.md` |

---

### 2. Arsip Kode, Domain Legacy, Skrip & Skema Pra-Cutover (`_archive/src/`, `_archive/scripts/`, `_archive/drizzle/`)

| Lokasi Arsip | Asal & Jumlah | Status & Pengganti Aktif di Sidra |
| :--- | :--- | :--- |
| `_archive/src/prototype/` | `src/prototype/` (`snapshots/` + `three-pillar/`, 70 berkas) | Referensi UI/UX beku pra-Stage 02; dipetakan ke `docs/2-specs/{settings-hub,deep-explorer,workspace-modes,sidra-config,academy,explore,ai}.md` |
| `_archive/src/domains/public-reader/` | `src/domains/public-reader/` (12 berkas) | Domain *legacy* sebelum refaktor; digantikan penuh oleh `src/domains/community/` & `src/pages/PublicReader.tsx` |
| `_archive/scripts/wave-migration/` | `scripts/*.py` + `main.py` (14 berkas) | Skrip restrukturisasi wave sekali pakai pra-`v0.0.0`; digantikan oleh `scripts/docs/*` & `scripts/version/*` |
| `_archive/drizzle/` | `drizzle/` + `drizzle.config.ts` (13 berkas) | Konfigurasi & migrasi Drizzle pra-cutover; digantikan oleh baseline tunggal `supabase/migrations/00000000000000_sidra_v0_baseline.sql` |
| `_archive/docs/plans/` | `docs/3-architecture/pre-v010-platform-plan.md` (1 berkas) | Blueprint historis fondasi Wave A–E pra-`v0.1.0` (diarsipkan pada `v0.4.1`); digantikan oleh `docs/1-product/roadmap.md` & `docs/changelog/changelog.jsonl` |
| `_archive/docs/v2/` | `docs/3-architecture/v020-v100-rearchitecture-plan.md` (1 berkas) | Blueprint transisi `v0.2.0–v1.0.0` (diarsipkan pada `5D` / `v0.5.6`); isinya disatukan penuh ke `docs/1-product/roadmap.md`, `docs/3-architecture/data-and-security.md`, & `docs/3-architecture/overview.md` |
