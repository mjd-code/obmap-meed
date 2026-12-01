---
title: "ADR-0015: Git-Branch Workflow Menggantikan Mockup & Snapshot Terpisah"
status: done
updated: 2026-11-20
summary: Menghentikan sistem mockup terpisah di src/prototype/ dan menggantinya dengan workflow Git branch (feat/*, exp/*, fix/*) + worktree.
---

# ADR-0015: Git-Branch Workflow Menggantikan Mockup & Snapshot Terpisah

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Memelihara kode prototipe kembar di src/prototype/ beserta salinan snapshots/ menggandakan pekerjaan dan menyia-nyiakan token.

### Keputusan yang Diambil
Memindahkan dan membekukan `src/prototype/` sebagai referensi baca saja di arsip sentral `_archive/src/prototype/` (terputus dari route/build aktif `src/App.tsx`). Seluruh eksperimen ke depan dilakukan langsung pada Git branch `exp/<slug>` di `src/domains/` dan snapshot versi dibuka lewat `git worktree`.

### Konsekuensi & Verifikasi
Mengeliminasi duplikasi frontend serta membuat riwayat eksperimen lebih bersih lewat branch dan annotated tag.
