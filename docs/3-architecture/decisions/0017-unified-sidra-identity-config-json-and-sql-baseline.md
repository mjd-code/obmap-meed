---
title: "ADR-0017: Kesatuan Identitas Sidra, .sidra/config.json & SQL Squash v0.0.0"
status: done
updated: 2026-11-20
summary: Menyeragamkan seluruh nama paket, storage, CSS scope, SDK, dan path konfigurasi ke Sidra serta men-squash 7 SQL menjadi 1 baseline.
---

# ADR-0017: Kesatuan Identitas Sidra, .sidra/config.json & SQL Squash v0.0.0

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Sisa nama kode historis yang beragam di storage keys, preset tema, config path, dan 7 file SQL pra-rilis menciptakan inkonsistensi teknis sebelum peluncuran.

### Keputusan yang Diambil
Menetapkan identitas tunggal Sidra (sidra-app, .sidra/config.json, .sidra/mindmap-layout.json, @sidra/sdk, SidraConfigDB, sidra-*, sidra-midnight, .sidra-themed-root), membuang shim legacy pada kode aktif (sambil menjaga utilitas CSS tata letak), dan menyatukan 7 SQL ke supabase/migrations/00000000000000_sidra_v0_baseline.sql.

### Konsekuensi & Verifikasi
Zero identity drift di seluruh codebase dengan validasi otomatis oleh docs:check.
