---
title: "ADR-0006: Tata Kelola Headless Controller & Hierarchical Store Bridge"
status: done
updated: 2026-11-20
summary: Memisahkan komponen >300 baris menjadi Orchestrator, Pure View, dan use<Feature>Controller serta memakai Write-Through Leaf Store Bridge.
---

# ADR-0006: Tata Kelola Headless Controller & Hierarchical Store Bridge

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Komponen besar yang mencampur JSX dengan banyak hook/store memicu bug sinkronisasi dan sulit dirawat.

### Keputusan yang Diambil
Menegakkan pola Headless Controller (<= 300 baris untuk View JSX), mutasi state lewat pure Zustand actions (tanpa React Context), pencegahan siklus bidirectional useEffect, Write-Through Bridge pada Leaf store, serta Canvas Frame Invalidation.

### Konsekuensi & Verifikasi
Komponen UI tetap deklaratif dan mudah diuji di Vitest; setiap penambahan store per-leaf wajib menjaga guard referensi.
