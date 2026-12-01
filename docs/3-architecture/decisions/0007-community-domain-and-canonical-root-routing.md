---
title: "ADR-0007: Domain community & Hard Cutover Root /:username"
status: done
updated: 2026-11-20
summary: Memindahkan public reader ke domain community dengan hard cutover rute kanonik /:username dan /@:username plus RESERVED_SLUGS 3 lapis.
---

# ADR-0007: Domain community & Hard Cutover Root /:username

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Rute lama sub-path tidak mencerminkan identitas cendekiawan yang kanonik dan memecah batas domain pembaca publik dengan fitur sosial.

### Keputusan yang Diambil
Memusatkan pembaca publik dan profil sosial ke src/domains/community/ dengan pola root /:username dan /@:username tanpa redirect legacy, dijaga daftar RESERVED_SLUGS di router SPA, ProfileService, dan SQL baseline.

### Konsekuensi & Verifikasi
URL karya dan sitasi menjadi bersih dan konsisten; folder legacy public-reader telah dipensiunkan ke arsip sentral _archive/src/domains/public-reader/.
