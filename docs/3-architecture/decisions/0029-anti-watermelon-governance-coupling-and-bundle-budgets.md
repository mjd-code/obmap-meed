---
title: "ADR-0029: Anti-Watermelon Governance, Coupling Ceilings & Bundle Budgets"
status: done
updated: 2026-11-22
summary: Menegakkan Anti-Watermelon Gate di docs:check, kewajiban 100% domain test floor, batas 300 LOC view, reduksi siklus coupling domain, dan anggaran ukuran bundle produksi.
---

# ADR-0029: Anti-Watermelon Governance, Coupling Ceilings & Bundle Budgets

- **Status:** Accepted / Docs Gate Active `v0.1.7` · Phase 1 Targets Verified `v0.2.0`
- **Tanggal:** 2026-11-22

### Konteks Masalah
Audit `v0.1.6` mendeteksi paradoks kualitas: `docs:check` memberi skor `10.00/10` sementara `16/19` spec bertanda `done` padahal menyimpan fitur Potemkin, `6` domain (`admin`, `collaboration`, `metadata`, `sync`, `vcs`, `sdk`) memiliki `0` file test, `16` siklus impor timbal-balik terjadi antar domain, `15` berkas `.tsx` melampaui 300 LOC, dan `dist/assets` membengkak hingga `4,94 MB` (entry chunk `900,4 KB`) dengan dependensi mati serta duplikasi `supabaseTypes.ts`.

### Keputusan yang Diambil
1. **Anti-Watermelon Docs Gate (`scripts/docs/check.mjs`):**
   - Spec berstatus `done` **dilarang keras** memakai `tests: [none: ...]`; seluruh `AC-*` wajib teruji oleh suite test nyata dan bebas placeholder/dead toggle (*Zero Theater Rule*).
   - `sqlPure` memvalidasi keberadaan `00000000000000_sidra_v0_baseline.sql` dan mewajibkan migrasi lanjutan mengikuti format kronologis `YYYYMMDDHHMMSS_<name>.sql`.
2. **100% Domain Test Floor & Coupling Hygiene (Fase 1 · `v0.2.0`):**
   - Seluruh 13 domain `src/domains/*` dan `src/sdk/` wajib memiliki minimal 1 suite unit/integrasi nyata.
   - Menghapus duplikasi `src/integrations/supabase/types.ts`, dependensi mati (`bun`, `bunx`, `three`, `drizzle*`, `postgres`, `next-themes`, `lovable*`), dan memangkas mutual domain cycles (`16` -> `<= 4`) via kontrak tipe bersama & facade domain.
   - Seluruh komponen view `.tsx` non-vendor wajib patuh batas `<= 300` LOC (Invariant #7).
3. **Bundle Budget:** Memecah entry chunk via `manualChunks` dan lazy-loading seed blueprints agar entry JS `< 350 KB` di Fase 1 dan `< 250 KB` pada GA (`v1.0.0`), dengan Landing Sandbox `< 65 KB` gzip.

### Konsekuensi & Verifikasi
- Mengubah scorecard dan pipeline verifikasi menjadi indikator kualitas nyata, bukan metrik kosmetik.
- Gate dokumen aktif langsung di `v0.1.7`; target kode diverifikasi bertahap hingga `v0.2.0` (`npm run verify && npm run build`).
