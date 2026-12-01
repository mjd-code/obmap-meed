---
title: "ADR-0003: Solver Deterministik vs Simulasi Free-Force"
status: done
updated: 2026-11-20
summary: Membatasi simulasi D3 kontinu hanya untuk Free-Force; diagram terstruktur memakai solver deterministik dengan fx/fy terkunci.
---

# ADR-0003: Solver Deterministik vs Simulasi Free-Force

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Menjalankan simulasi gaya D3 pada Mindmap, Org Chart, Timeline, dan Fishbone menyebabkan simpul bergetar, boros CPU, dan label saling bertabrakan.

### Keputusan yang Diambil
Menetapkan pemisahan eksplisit di layoutCategory.ts: hanya Free-Force yang menjalankan simulasi D3 kontinu, sedangkan Mindmap, Org, Timeline, Fishbone (dan target Argument Map / Skill Tree) menggunakan solver deterministik bebas-tabrakan dengan fx/fy terkunci.

### Konsekuensi & Verifikasi
Zero-jitter dan target 60 FPS pada graf terstruktur; mutasi visual wajib memanggil graphRef.current?.refresh?.() serta transisi reparenting ditangani transitionController.ts.
