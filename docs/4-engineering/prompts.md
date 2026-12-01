---
title: Template Prompt Kerja Agen Sidra
status: done
updated: 2026-11-22
summary: Template prompt kerja agen berbasis Auto-Triage, 5-Layer Taxonomy, 4-Scope Config, dan Anti-Watermelon DoD.
---

# Template Prompt Agen Berbasis Auto-Triage

Berkat protokol **Auto-Triage & Hybrid Gate** di [`AGENTS.md`](../../AGENTS.md), Anda dapat menulis permintaan alami — agen otomatis membaca L0, `glossary.md`, dan `docs/2-specs/`, lalu menampilkan **Triage Card** untuk disetujui sebelum menyentuh kode.

### 1. Implementasi Fitur Terencana (`feat/*`, 2-Gate)

```text
Baca L0, docs/1-product/glossary.md (5-Layer Taxonomy), ADR terkait, dan spec: docs/2-specs/<fitur>.md
Mulai `npm run work:start -- --type feat --slug <slug>`. Patuhi 4-Scope Config (Scope A/B/C/D), <= 300 LOC view, English-first i18n + <HelpHint />, & Zero Theater Rule. Jalankan `npm run verify` + `npm run build`, lalu tunggu Gate 2 approval sebelum `npm run work:ship -- --type feat [--bump patch] --area <domain> --specs docs/2-specs/<fitur>.md --summary "<ringkasan>"`. Jangan git push.
```

### 2. Eksperimen UI/UX Langsung di Domain (`exp/*`, 2-Gate)

```text
Baca L0 dan docs/4-engineering/workflow.md.
Mulai `npm run work:start -- --type exp --slug <slug>` di src/domains/<domain>/ (jangan ubah _archive/ atau main dulu). Review di browser lalu tunggu keputusan Gate 2: promote (`work:ship -- --type feat --specs ...`) atau batal (`exp:abort -- --archive`).
```

### 3. Perbaikan Bug / Refactor / Docs Lokal (`fix/*` / `refactor/*` / `docs/*`, 1-Gate)

```text
Baca L0 dan spec docs/2-specs/<fitur>.md.
Mulai `npm run work:start -- --type <fix|refactor|docs> --slug <slug>`, selesaikan perbaikan + test regresi nyata. Jika `npm run verify` & `npm run build` hijau dan scope tetap lokal, langsung `npm run work:ship -- --type <fix|refactor|docs> --area <domain> --specs docs/2-specs/<fitur>.md --summary "<ringkasan>"`. Jangan git push.
```

### 4. Mode Diskusi & Audit (Read-Only)

```text
MODE DISKUSI ONLY — dilarang mengubah file kode, docs, atau state git.
Baca L0 dan docs/2-specs/<fitur>.md, lalu analisis opsi desain untuk <pertanyaan>.
```
