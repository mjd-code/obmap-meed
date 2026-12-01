---
title: "ADR-0012: @sidra/sdk Ber-Sandbox & 12 Extension Points"
status: done
updated: 2026-11-22
summary: Menstandarkan @sidra/sdk berbasis Web Worker / Iframe CSP dengan manifest izin eksplisit dan 12 extension points.
---

# ADR-0012: `@sidra/sdk` Ber-Sandbox & 12 Extension Points

- **Status:** Accepted / Implemented (Refined by ADR-0022 & ADR-0026; `pluginRegistry.ts` legacy dipensiunkan di Fase 1)
- **Tanggal:** 2026-11-20

### Konteks Masalah
Ekstensi komunitas tidak boleh berjalan langsung di DOM thread utama karena berisiko membocorkan token sesi atau merusak performa 60 FPS.

### Keputusan yang Diambil
Membungkus registry internal (WorkspaceViewRegistry, CommandRegistry, configRegistry, schemaRegistry, pluginRegistry) ke kontrak @sidra/sdk ber-sandbox dengan izin minimal (ui:only, vault:read/write, graph:read) yang terdaftar di blok extensions .sidra/config.json.

### Konsekuensi & Verifikasi
Ekstensibilitas setara Obsidian dapat dibangun bertahap tanpa mengorbankan keamanan RLS dan performa kanvas.
