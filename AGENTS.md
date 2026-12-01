# AGENTS.md — Pedoman Kerja Agen AI Sidra

**Sidra** (`sidra-app`, `sidra.app`) adalah **Local-First Visual Knowledge OS & Honest Social Knowledge Network** berbasis React 18 SPA, Vite 5, TypeScript 5, Tailwind CSS, Radix UI, CodeMirror 6, `react-force-graph-2d`, Zustand, IndexedDB (`SidraConfigDB`/`SidraAssetsDB`), File System Access API, dan Supabase.

- **Single Version Source:** `package.json` (otomatis via `scripts/version/`). **Off-Roadmap Rule:** Update di luar fase `docs/1-product/roadmap.md` wajib memakai sub-versi `--bump sub` (`0.5.7` → `0.5.7.1`, `0.5.7.2`); `--bump minor` (`0.6.0`) khusus milestone fase `roadmap.md`.
- **Kunci Ontologi (5 Lapis Ortogonal, `ADR-0023` & `ADR-0033`):** `Data` (`Vault` → `Folder`/`Note`) · `Workspace Mode` (`Freeform` → `Atlas` → `Studio` → `Study`) · `Workspace View` (`Document`, `Canvas`, `Explorer Views`: `Table`/`Cards`/`Tree`) · `Canvas Layout` (`Free-Force` vs deterministic solvers) · `Public Format` (`atlas`, `publication`, `course`, `template`). **Satu Kata = Satu Konsep** (`Studio` khusus Workspace Mode; `Draft` khusus status belum terbit; **Nol `"Lens"`/`"Academy"`**).
- **4-Scope Config (`ADR-0026`, `ADR-0033`):** **`Workspace Settings`** (`Setup 1: workspace_setup · Personal 8 · Vault 7`) menegakkan pemisahan **Scope A** User Prefs (`personal_advanced`) ≠ **Scope B** Vault Manifest `.sidra/config.json` v4 (`vault_advanced`) ≠ **Scope C** Volatile (`workspace-state.json`, `mindmap-layout.json`, `SidraAssetsDB` `plugin_kv`) ≠ **Scope D** Server RLS.

---

## 1. Protokol Baca 4 Lapis (Wajib & Hemat Token)

1. **L0 (Selalu baca di awal sesi):** [`AGENTS.md`](AGENTS.md) → [`docs/README.md`](docs/README.md) → [`docs/context.md`](docs/context.md).
2. **L1 (Baca sesuai tugas):** Hanya [`docs/1-product/product.md`](docs/1-product/product.md), [`docs/1-product/glossary.md`](docs/1-product/glossary.md), spec terkait di `docs/2-specs/*.md`, atau `docs/3-architecture/*` (`overview.md`, `data-and-security.md`, `ADR-*`) yang relevan.
3. **L2 (Saat butuh proses/SDK):** `docs/4-engineering/*` atau `docs/5-developers/*`.
4. **L3 (DILARANG dibaca rutin):** `_archive/**`, `docs/changelog/**`, `docs/_generated/**` — baca hanya jika diminta eksplisit.

---

## 2. Perintah Otomasi & Verifikasi

- Dev/Build: `npm run dev` (8080) · `npm run build` · Check: `npx tsc --noEmit` · `npx vitest run` (**DILARANG** `bun test`) · `npm run lint`
- Docs & Verifikasi Penuh: `npm run docs:build` · `npm run docs:check` · `npm run verify`
- Git & Lifecycle: `npm run git:setup` · `npm run git:backup` · `work:start` · `work:ship [--phase <ID>]` · `exp:abort` · `release:rollback` · `release:squash`

---

## 3. Peta 13 Domain Aktif (`src/domains/`) & `_archive/`

- **Core & Knowledge:** `vault`, `editor`, `graph`, `metadata`, `vcs`, `sync`
- **Shell, Hub, Governance & Auth:** `workspace`, `dashboard`, `settings`, `auth`, `admin`
- **Social & Discovery:** `collaboration`, `community`
- **Global & SDK:** `src/global/{api,components,config,hooks,i18n,stores,types,ui,utils}` (`@/`) dan `src/sdk/` (`@sidra/sdk`).
- **Central Archive (`_archive/`):** arsip dingin beku (terpetakan di `_archive/MIGRATION-MAP.md`). Eksperimen baru wajib memakai Git Branch (`exp/*`).

---

## 4. Sepuluh Invariant & Aturan Anti-Watermelon (`docs/4-engineering/coding-rules.md`)

1. **Zero Feature Deletion:** Jangan hapus fitur/paket atau arsip tanpa instruksi/blueprint.
2. **Deterministic Solvers:** Hanya `free-force` menjalankan simulasi D3 kontinu; solver lain deterministik dengan `fx`/`fy` terkunci (`layoutCategory.ts`).
3. **Pure Zustand Actions & Modularitas:** Mutasi state melalui pure actions; jaga batas antar domain (kurangi siklus impor).
4. **Database & Migrations:** Jangan ubah `00000000000000_sidra_v0_baseline.sql`; migrasi baru wajib kronologis `YYYYMMDDHHMMSS_<nama>.sql` + `GRANT` ke `authenticated` & `service_role` + RLS simetris. Privileged profile, redirect, and vault-member lookups use narrowly scoped Supabase Edge Functions with in-code identity and resource checks, avoiding exposed `SECURITY DEFINER` RPCs so sensitive reads stay bounded to intended callers.
5. **Private Storage Buckets:** `vault-media` & `avatars` wajib di `<user_uuid>/...` dan diakses via `createSignedUrl` (bukan `getPublicUrl`).
6. **Isolated Frontmatter & 4-Scope Config:** CM6 tetap bersih; YAML via `EditorPropertiesPanel.tsx`; hormati Scope A vs B vs C vs D.
7. **Headless Controller (`<= 300` LOC) & Zone Contract (`ADR-0033`):** Pisah `Orchestrator`, pure view `.tsx` (`<= 300` LOC), & `use<Feature>Controller.ts`; patuhi Zone Placement Contract chrome & batas quick control (`Workspace Settings ⊇ Quick Controls`).
8. **Single Source of Truth:** Dilarang menduplikasi store ke `useState` lokal atau loop `useEffect` dua arah.
9. **Hierarchical Store Bridge:** *Per-leaf store* menyinkron ke global via Write-Through & Broadcast Bridge.
10. **Canvas2D Refresh, `@sidra/sdk` & Zero Theater:** Mutasi kanvas statis wajib memanggil `graphRef.current?.refresh?.()`; plugin & core plugin wajib lewat `@sidra/sdk` (`app.*`). **DILARANG** placeholder SVG statis, angka palsu, dead toggle, UI campur non-i18n (wajib English-first `en`/`id` + `<HelpHint />`), atau menandai spec `done` tanpa test nyata (`ADR-0029`).

---

## 5. Protokol Auto-Triage, Hybrid Gate & Penyelesaian Tugas

1. **Auto-Triage (Gate 1):** Baca L0 + `glossary.md` + `docs/2-specs/`, tampilkan **Triage Card** ringkas (**Jalur**, **Branch**, **Dampak Docs & Target Versi**) sebelum edit. *(Diskusi read-only: langsung jawab tanpa mengubah berkas).*
2. **Hybrid Gate:**
   - `feat/*` & `exp/*` (**2-Gate**): Approve Gate 1 → `npm run work:start` → kerja & verifikasi (`npm run verify && npm run build`) → **Gate 2 approve** sebelum `work:ship` (wajib `--specs` untuk `exp/*`).
   - `fix/*`, `docs/*`, `refactor/*` kecil (**1-Gate**): Approve Gate 1 → `work:start` → kerja → jika `npm run verify` hijau & scope tidak melebar, langsung `work:ship`.
3. **DILARANG `git push`** kecuali diperintahkan eksplisit oleh pemilik proyek. Gunakan skrip Node.js untuk operasi massal.
