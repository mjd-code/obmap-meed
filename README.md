# Sidra — Local-First Visual Knowledge OS & Honest Social Knowledge Network

**Sidra** (`sidra-app`, `sidra.app`) adalah workspace pengetahuan visual *local-first* berbasis berkas Markdown (`.md`) + YAML Frontmatter dan Vault Manifest portabel **`.sidra/config.json`**, memadukan editor bersih CodeMirror 6, kanvas graf Canvas2D deterministik, Essential VCS bebas friksi Git CLI, dan mode belajar terstruktur (`Study`).

> **Filosofi Inti:** *"Plaintext Sovereignty at the Root. Orthogonal Views in the Middle. Behavioral Modes on Top. Honest Knowledge Network at the Edge."*
> **Motto:** *"Capture Freely. Map Visually. Publish with Rigor. Learn Without Lock-in."*

---

## Ringkasan Arsitektur & Taksonomi 5 Lapis

- **Stack:** React 18 SPA · Vite 5 · TypeScript 5 · Tailwind CSS · Radix UI · CodeMirror 6 · `react-force-graph-2d` · Zustand · Supabase (Auth, Postgres RLS, Private Storage).
- **Taksonomi 5-Lapis:** `Data` (`Vault` → `Folder`/`Note`) · `Workspace Mode` (`Freeform` → `Atlas` → `Studio` → `Study`) · `Workspace View` (`Document`, `Canvas`, `Explorer Views`) · `Canvas Layout` (`Free-Force` vs deterministic solvers) · `Public Format` (`atlas`, `publication`, `course`, `template`).
- **4-Scope Config:** User Preferences (Scope A) terpisah dari Vault Manifest `.sidra/config.json` (Scope B), Volatile/Runtime State `.sidra/workspace-state.json` & `SidraAssetsDB` (Scope C), dan Server RLS (Scope D).
- **Extension SDK:** `@sidra/sdk` v1 (`src/sdk/`) dengan 11 Domain Facades (`app.*`) & runtime 3-tier sandbox.
- **Database Baseline:** `supabase/migrations/00000000000000_sidra_v0_baseline.sql`.

---

## Quickstart & Perintah Penting

```bash
# 1. Jalankan server pengembangan (port 8080)
npm run dev

# 2. Konfigurasi git lokal (author sidra-dev + commit-msg hook)
npm run git:setup

# 3. Bangun artefak dokumentasi & versi otomatis
npm run docs:build

# 4. Jalankan verifikasi penuh (TypeScript, Vitest, ESLint, Docs Scorecard)
npm run verify

# 5. Build produksi
npm run build

# 6. Mulai & selesaikan kerja per branch secara bersih (tanpa git push)
npm run work:start -- --type feat --slug nama-fitur
npm run work:ship -- --type feat --area domain --specs docs/2-specs/fitur.md --summary "Ringkasan perubahan"

# 7. Buat backup portabel .bundle lokal (tersimpan di backups/)
npm run git:backup
```

> Gunakan `npx vitest run` untuk pengujian unit (bukan `bun test`).

---

## Peta Dokumentasi (`docs/` v2 — 4 Lapis Memori)

- **L0 Hot Memory:** [`AGENTS.md`](AGENTS.md) · [`docs/README.md`](docs/README.md) · [`docs/context.md`](docs/context.md)
- **L1 Product & Specs:** [`docs/1-product/product.md`](docs/1-product/product.md) · [`docs/1-product/glossary.md`](docs/1-product/glossary.md) · [`docs/1-product/roadmap.md`](docs/1-product/roadmap.md) · [`docs/3-architecture/overview.md`](docs/3-architecture/overview.md) · [`docs/3-architecture/data-and-security.md`](docs/3-architecture/data-and-security.md)
- **L2 Engineering & Developers:** [`docs/4-engineering/workflow.md`](docs/4-engineering/workflow.md) · [`docs/5-developers/README.md`](docs/5-developers/README.md)
- **L3 Archive & Generated:** [`_archive/`](_archive/README.md) · `docs/changelog/` · `docs/_generated/scorecard.md`
