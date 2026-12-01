---
title: Sidra — Peta Dokumentasi 4 Lapis (Docs v2.1)
status: done
updated: 2026-11-23
summary: Peta navigasi dan protokol baca 4 lapis (L0-L3) serta graf ketergantungan Docs v2.1 untuk agen AI dan pengembang Sidra.
---

# Portal Dokumentasi Sidra (Docs v2.1)

Dokumentasi Sidra dibagi menjadi **4 Lapis Memori (L0–L3)** agar agen AI dan pengembang selalu bekerja dengan konteks ringkas, jujur, akurat, dan hemat token.

```mermaid
flowchart LR
    L0["L0 · HOT MEMORY (<= 22 KB total)<br/>AGENTS.md + docs/README.md + docs/context.md"] --> L1["L1 · CANONICAL SPECS (<= 12 KB/spec)<br/>1-product/* + 2-specs/*.md + 3-architecture/*"]
    L1 --> L2["L2 · WORKFLOW & GUIDES<br/>4-engineering/* + 5-developers/*"]
    L2 --> L3["L3 · ARCHIVE & GENERATED<br/>../_archive/* + changelog/* + _generated/*"]
```

### Protokol Baca Agen (Token-Efficient)
1. **L0 (Wajib di awal sesi):** Baca `AGENTS.md`, `docs/README.md`, dan `docs/context.md`.
2. **L1 (Sesuai tugas):** Baca konstitusi/glosarium (`1-product/*`), spec `2-specs/<fitur>.md`, dan arsitektur (`3-architecture/*`) yang relevan.
3. **L2 (Saat butuh proses/SDK):** Baca `docs/4-engineering/*` atau `docs/5-developers/*`.
4. **L3 (Jangan dibaca rutin):** `../_archive/`, `docs/changelog/`, dan `docs/_generated/` (termasuk `graph.json` backlinks & impact radius) — baca hanya sesuai kebutuhan.

### Peta Direktori Aktif

| Lapis | Lokasi | Isi & Fungsi Utama |
| :---: | :--- | :--- |
| **L0** | [`../AGENTS.md`](../AGENTS.md) | Aturan inti agen, 10 invariant, Anti-Watermelon rules, protokol rilis |
| **L0** | [`context.md`](context.md) | Versi aktif, temuan audit, known gaps, dan antrean eksekusi berikutnya |
| **L1** | [`1-product/product.md`](1-product/product.md) | Konstitusi Produk v2: 7 prinsip, 5-layer taxonomy, 4 mode kontrak, non-goals |
| **L1** | [`1-product/glossary.md`](1-product/glossary.md) | Kamus 5-lapis ortogonal, istilah epistemik, & daftar istilah pensiun |
| **L1** | [`1-product/roadmap.md`](1-product/roadmap.md) | Peta rilis `v0.0.0 -> v1.0.0`, kode `Fase 0–7`, & status 23 spec |
| **L1** | `2-specs/*.md` | 23 spec fitur kanonik (`AC`, `phases`, `depends_on`, Anti-Patterns, Code Anchors) |
| **L1** | [`3-architecture/overview.md`](3-architecture/overview.md) | Stack, routing, peta 13 domain, 4-Scope Config, batas layanan |
| **L1** | [`3-architecture/data-and-security.md`](3-architecture/data-and-security.md) | Baseline SQL `v0.0.0`, migrasi kronologis, RLS, `CHECK`, 4-Scope |
| **L1** | `3-architecture/decisions/*.md` | 34 Architecture Decision Records (`0001`–`0034`, termasuk `superseded_by`) |
| **L2** | [`4-engineering/workflow.md`](4-engineering/workflow.md) | Anti-Ambiguity Pre-Flight, Auto-Triage, Hybrid Gate, Git-Branch workflow |
| **L2** | [`4-engineering/versioning.md`](4-engineering/versioning.md) | SemVer mulai `v0.0.0`, ritme sub-fase, `work:ship`, rollback/squash |
| **L2** | [`4-engineering/coding-rules.md`](4-engineering/coding-rules.md) | 10 invariant kode, English-first i18n, `<HelpHint />`, Zero Theater |
| **L2** | [`4-engineering/testing.md`](4-engineering/testing.md) | Vitest 2-lapis, celah domain test, & Anti-Watermelon DoD |
| **L2** | [`4-engineering/docs-rules.md`](4-engineering/docs-rules.md) | Docs v2.1: batas KB, `graph.json`, Execution DAG, 10 metrik `docs:check` |
| **L2** | [`4-engineering/prompts.md`](4-engineering/prompts.md) | Template prompt kerja agen berbasis konstitusi v2 |
| **L2** | [`5-developers/README.md`](5-developers/README.md) | Portal developer `@sidra/sdk` v1, pemisahan Services vs SDK vs API |
| **L3** | `../_archive/` · `changelog/` · `_generated/` | Arsip dingin, JSONL log, `index.json`, `features.json`, `graph.json`, scorecard |
