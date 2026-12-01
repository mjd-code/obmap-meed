---
title: "ADR-0001: Restrukturisasi Bounded Domains Modular"
status: done
updated: 2026-11-20
summary: Memecah kode aplikasi menjadi bounded domains terisolasi dengan pola Orchestrator, View, dan shared/{api,hooks,stores,utils}.
---

# ADR-0001: Restrukturisasi Bounded Domains Modular

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Struktur folder datar sebelumnya mencampur komponen UI, state, dan integrasi backend sehingga memicu ketergantungan silang yang sulit diuji.

### Keputusan yang Diambil
Mengorganisasi fitur ke dalam folder terisolasi di src/domains/<domain>/ (admin, auth, collaboration, community, editor, graph, metadata, settings, sync, vault, vcs, workspace, serta target dashboard), berkomunikasi memakai alias @/ tanpa impor komponen view antar-domain secara langsung.

### Konsekuensi & Verifikasi
Batas tanggung jawab modul tegas dan aman untuk refaktor lokal; membutuhkan disiplin pembaruan jalur impor @/, dan folder legacy public-reader telah dipindahkan ke arsip sentral _archive/src/domains/public-reader/.
