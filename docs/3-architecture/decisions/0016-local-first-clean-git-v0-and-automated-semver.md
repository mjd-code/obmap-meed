---
title: "ADR-0016: Clean Local Git v0.0.0, Author Tunggal & Automated SemVer"
status: done
updated: 2026-11-20
summary: Memulai branch main bersih dari v0.0.0 dengan author sidra-dev, hook commit-msg, backup .bundle, dan otomasi npm run release.
---

# ADR-0016: Clean Local Git v0.0.0, Author Tunggal & Automated SemVer

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Riwayat git awal memiliki 163 commit campur-aduk tanpa tag dan 4 identitas author berbeda padahal aplikasi belum pernah dirilis ke publik.

### Keputusan yang Diambil
Mengarsipkan 163 commit lama di legacy/v0-archive + bundle lokal, membuat orphan branch main mulai v0.0.0 dengan identitas lokal sidra-dev <dev@sidra.local>, hook .githooks/commit-msg, dan skrip npm run release (tanpa git push otomatis).

### Konsekuensi & Verifikasi
Riwayat rilis bersih dan deterministik sepenuhnya secara lokal; pemilik proyek memegang kendali penuh saat push manual ke GitHub.
