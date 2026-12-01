---
title: Aturan Penulisan Docs v2.1 & Anti-Watermelon Scorecard
status: done
updated: 2026-11-23
summary: Aturan 4-lapis Docs v2.1, standar pengkodean Fase 0-7 (<Angka><Huruf>), batas KB, skema frontmatter (depends_on/superseded_by/phases), graph.json, & Scorecard docs:check.
---

# Aturan Dokumentasi v2.1 & Rumus 10 Metrik Scorecard

Dokumentasi Sidra dikelola memakai `npm run docs:build` dan `npm run docs:check` untuk menjaga konsistensi ontologi, akurasi status, ketergantungan graf (`graph.json`), keterlacakan Fase (`Fase 0–7`), dan efisiensi token.

### Batas Ukuran & Struktur Frontmatter

- **L0 Hot Memory:** Total gabungan `AGENTS.md` (≤ 8 KB) + `docs/README.md` (≤ 4 KB) + `docs/context.md` (≤ 10 KB) wajib **≤ 22 KB**.
- **L1 & L2 Dokumen:** Setiap spec di `docs/2-specs/*.md` **≤ 12 KB**; tiap ADR `0001–0034` di `docs/3-architecture/decisions/*.md` **≤ 4 KB**; `glossary.md` ≤ 14 KB; **`roadmap.md` dikecualikan tanpa batas per-file (peta rilis & dependensi induk komprehensif)**; `docs-rules.md` & `testing.md` ≤ 8 KB; total seluruh dokumen aktif (di luar `_archive/`, `docs/changelog/`, `docs/_generated/`) **≤ 250 KB**.
- **L3 Changelog & Generated:** Ringkasan setiap baris `docs/changelog/changelog.jsonl` wajib **≤ 280 karakter**. `CHANGELOG.md`, `llms.txt`, `index.json`, `features.json`, `graph.json`, `scorecard.md`, dan `version.generated.ts` **dilarang** diedit manual.
- **Frontmatter Wajib:** Setiap dokumen aktif wajib memuat `title`, `status` (`idea|planned|partial|done|deprecated`), `updated`, dan `summary`, plus opsional **`depends_on: [...]`** dan **`superseded_by: "..." | [...]`** (divalidasi anti-broken-ref & diindeks ke `docs/_generated/graph.json`). Khusus `docs/2-specs/*.md`, wajib memuat `domain`, `phases` (valid terhadap `/^\d+[A-Z]$/` & `roadmap.md`), `code`, `tests`, `decisions`, `### Acceptance Criteria` (`AC-1..AC-N`), `### Anti-Patterns / Forbidden Shortcuts`, dan `### Code Anchors`.

### Standar Pengkodean `Fase <Angka><Huruf>` (`Fase 0–7`)

1. **Gramatika Tunggal (`/^\d+[A-Z]$/`):** Seluruh milestone produk/rekayasa memakai istilah tunggal **`Fase`** berkode `<Angka><Huruf>` (`0A`–`7C`) di atas integer murni `Fase 0–7`. Dilarang memakai istilah lama atau angka desimal fase yang dipensiunkan di [`glossary.md`](../1-product/glossary.md) pada dokumen aktif *(berkas test `Wave*.test.*` & `changelog.jsonl` historis tetap utuh)*.
2. **Khusus Milestone Produk/Rekayasa:** Rilis patch `docs/*` tidak memakai kode Fase — dicatat di `CHANGELOG.md`.
3. **Target Versi & Prasyarat Teknis Murni:** Versi masa depan di `roadmap.md` ditulis sebagai rentang/milestone (`v0.5.x`, `v0.6.0`…`v1.0.0`) hingga resmi `SHIPPED`; kolom `Prasyarat` hanya memuat dependensi teknis murni tanpa kolom duplikat `Unlocks`; setiap baris diklasifikasikan ke 4 Tier (`SHIPPED | MANDATORY | RECOMMENDED | OPTIONAL`).
4. **Keterlacakan Silang Tervalidasi:** Seluruh `23` spec di `docs/2-specs/*.md` wajib mencantumkan `phases: [...]` non-kosong yang cocok `/^\d+[A-Z]$/` dan terpetakan di Bagian 3 [`roadmap.md`](../1-product/roadmap.md) (diverifikasi otomatis oleh `docs:check` dan diekspor ke `features.json`).

### Aturan Kejujuran Anti-Watermelon & Evidence-Gated (`docs:check`)

1. **Genuine Done Gate:** Spec `status: done` **DILARANG** memakai `tests: ["none: ..."]`; seluruh `AC-*` wajib teruji file test nyata tanpa placeholder SVG, dead toggle, atau angka hardcoded palsu.
2. **Evidence-Gated Mastery & Zero-Theater (`ADR-0032`):** Klaim penguasaan `applied` wajib tertaut ke `artifact_work_id` (`CHECK`), `mentor` bersifat read-only computed, fitur *Vitality* diuji sebagai fungsi pure TS, dan feedback AI otomatis dilarang dipalsukan sebelum `v0.9.0`.
3. **Multi-Migration SQL:** `00000000000000_sidra_v0_baseline.sql` wajib tetap utuh dan beku; migrasi baru hanya berformat kronologis `YYYYMMDDHHMMSS_<nama>.sql`.
4. **Zero Legacy Terms:** Dilarang memunculkan istilah terlarang/pensiunan di bagian bawah [`glossary.md`](../1-product/glossary.md) pada kode maupun dokumentasi aktif.

### Sepuluh Dimensi Scorecard (`npm run docs:check`, Target ≥ 9.0)

| # | Dimensi | Kriteria Utama (Skala 0–10) |
| :---: | :--- | :--- |
| 1 | **Completeness** | 100% arsip v1 dipetakan di `_archive/MIGRATION-MAP.md` + 23 specs wajib ada + seluruh 13 domain `src/domains/` terdokumentasi |
| 2 | **Traceability** | 100% entri `changelog.jsonl` valid + semua spec punya `status`, `code` (`done`/`partial`), `decisions` ADR, & `phases` valid terhadap `roadmap.md` |
| 3 | **Machine-Readability** | 100% docs aktif ber-frontmatter valid + seluruh artefak `docs:build` (`index.json`, `features.json`, `graph.json`) segar |
| 4 | **Decision Governance** | Seluruh `>= 34` ADR ber-frontmatter valid, ≤ 4 KB/file, 0 banned terms |
| 5 | **Actionability** | 100% spec fitur memuat `AC-1..AC-N` dan `## Code Anchors` |
| 6 | **Accuracy & Identity Purity** | 0 broken links, 0 broken `depends_on`/`superseded_by`, 0 broken `code:` paths, 0 banned terms, SQL kronologis |
| 7 | **DRY / Single Source of Truth** | Marker otomatis di `CHANGELOG.md`, `roadmap.md`, `context.md` sinkron; 0 judul spec duplikat |
| 8 | **Test Alignment** | Spec `done` punya `tests:` nyata (tanpa `none:`); `partial` punya `tests:`/`none:`; test domain di `__tests__/` |
| 9 | **Token Efficiency** | L0 ≤ 22 KB, active ≤ 250 KB, batas per-file & changelog ≤ 280 char terpenuhi |
| 10 | **Automation & Local Git** | Skrip `package.json`, `.githooks/commit-msg`, author `sidra-dev`, parity versi sinkron |
