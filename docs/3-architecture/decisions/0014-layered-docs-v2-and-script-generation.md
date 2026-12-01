---
title: "ADR-0014: Dokumentasi 4 Lapis (L0-L3) & Generasi Otomatis"
status: done
updated: 2026-11-20
summary: Mengganti 68 dokumen v1 yang membengkak dengan arsitektur 4 lapis L0-L3, batas KB ketat, dan skrip generator/validator otomatis.
---

# ADR-0014: Dokumentasi 4 Lapis (L0-L3) & Generasi Otomatis

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Dokumentasi v1 membengkak hingga ratusan KB dengan duplikasi lintas file dan changelog panjang yang menghabiskan konteks LLM.

### Keputusan yang Diambil
Mengarsipkan docs v1 ke `_archive/docs/v1/` (di bawah arsip sentral `_archive/`) dan membangun docs v2 4 lapis (L0 <= 22 KB, 18 canonical specs <= 12 KB/file, changelog JSONL ringkas <= 280 char) yang digenerate serta divalidasi otomatis oleh `npm run docs:build` dan `npm run docs:check`.

### Konsekuensi & Verifikasi
Konteks awal sesi agen turun drastis dengan akurasi path kode dan metrik Scorecard yang selalu terukur.
