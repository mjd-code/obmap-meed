---
title: "ADR-0005: Essential VCS In-Browser Bebas Friksi Git CLI"
status: done
updated: 2026-11-20
summary: Menyediakan Snapshot, Visual Diff, Branch, Fork, dan Knowledge Merge Request langsung di browser tanpa menuntut Git CLI.
---

# ADR-0005: Essential VCS In-Browser Bebas Friksi Git CLI

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Pengguna non-developer membutuhkan riwayat revisi, diff visual Markdown/YAML, dan usulan perubahan kolaboratif tanpa kerumitan CLI Git.

### Keputusan yang Diambil
Membangun src/domains/vcs/ (vcsDiffEngine.ts, VcsInteractiveMergeModal.tsx, VcsCreateMergeRequestModal.tsx, snapshot/rollback) untuk menyatukan Essential VCS ke antarmuka editor dan kolaborasi.

### Konsekuensi & Verifikasi
Kolaborasi konten akademik dan dokumentasi dapat diaudit secara visual; menjaga paritas dengan skema revisi Supabase.
