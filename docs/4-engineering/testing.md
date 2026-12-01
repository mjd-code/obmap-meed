---
title: Strategi Pengujian 4-Lapis & Definition of Done
status: done
updated: 2026-11-24
summary: Arsitektur pengujian 4-lapis (Domain Unit, Cross-Domain Integration, SQL/RLS Contracts, Playwright Critical E2E) berbasis Vitest di atas baseline 62 file / 352 test (v0.5.5).
---

# Strategi Pengujian 4-Lapis & Definition of Done

Seluruh verifikasi unit & integrasi dijalankan di Node.js/Vitest melalui **`npx vitest run`** (atau `npm test` / `npm run verify`). **Jangan gunakan `bun test`** karena perbedaan kompatibilitas mock browser/jsdom.

### Arsitektur Pengujian 4-Lapis (`v0.5.5 → v1.0.0`)

1. **Lapis 1 — Co-located Domain & Global (`src/domains/<domain>/__tests__/` & `src/global/**/__tests__/`):**
   Setiap domain hanya memiliki **satu** folder `__tests__/` tepat di tingkat pertama domain (termasuk `src/sdk/__tests__/`). **Dilarang** menaruh `__tests__/` bersarang di dalam `shared/` atau `components/` (divalidasi `npm run docs:check`).
2. **Lapis 2 — Sentral Lintas-Domain & Guard (`src/test/` & `HardcodedUiStringGuard` `5F`):**
   Folder [`src/test/`](../../src/test/setup.ts) mengelola setup global, lifecycle repositori (`versionLifecycle.test.ts`), serta pengujian integrasi lintas-domain & Zone Placement Contract chrome (`5D`).
3. **Lapis 3 — SQL/RLS Security Contracts (`Fase4ASqlAndPolicySymmetry.test.ts` + `supabase/tests/rls_security_contracts.sql` `5F`):**
   Memverifikasi simetri `PolicyEngine` klien vs Postgres RLS (`set_note_subtree_status`, blokir `visibility: private`, & RPC `evaluate_user_achievements`).
4. **Lapis 4 — Browser E2E Nyata (`e2e/critical-flows.spec.ts` via `@playwright/test` `5F`):**
   Menguji 5 alur kritis nyata di Chromium (Desktop + Mobile): `Workspace Settings` (`Setup 1 · Personal 8 · Vault 8`), Folder Publishing + Privacy Gate, `<InteractiveTable />`, switch `EN↔ID`, & Achievement Provenance (`5G`).

### Baseline Terverifikasi Saat Ini (`v0.5.5`)

- **Cakupan Saat Ini:** **`62` file test / `352` test case lulus** pada `npm run verify` mencakup toàn bộ **13 domain aktif** (`admin`, `auth`, `collaboration`, `community`, `dashboard`, `editor`, `graph`, `metadata`, `settings`, `sync`, `vault`, `vcs`, `workspace`) + `src/sdk/` + `src/global/` + `src/test/`.
- **Arsip Sentral (`_archive/src/prototype/`):** Dikecualikan di `vitest.config.ts` & `eslint.config.js`.

### Definition of Done (DoD) Anti-Watermelon Setiap Tugas

1. `npx tsc --noEmit` — 0 error TypeScript.
2. `npx vitest run` — 100% seluruh suite aktif lulus tanpa skip/relaksasi; fitur baru atau bug fix wajib menyertakan test regresi nyata.
3. `npm run lint` — 0 error dan 0 warning ESLint.
4. `npm run build` — Build produksi Vite berhasil serta memenuhi anggaran chunk ([ADR-0029](../3-architecture/decisions/0029-anti-watermelon-governance-coupling-and-bundle-budgets.md)).
5. `npm run docs:check` — Seluruh 10 dimensi Scorecard `>= 9.0/10` dan 0 banned terms; spec hanya boleh bertanda `done` bila 100% `AC-*` teruji nyata tanpa placeholder atau dead toggle.
