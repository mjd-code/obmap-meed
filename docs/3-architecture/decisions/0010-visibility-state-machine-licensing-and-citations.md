---
title: "ADR-0010: State Machine Visibilitas, CC BY-SA 4.0 & Sitasi Lintas-Vault"
status: partial
updated: 2026-11-20
summary: Menetapkan 4 state visibilitas (public_listed, public_unlisted, shared, private), lisensi default CC BY-SA 4.0, dan Publish/Access AS & WITH.
---

# ADR-0010: State Machine Visibilitas, CC BY-SA 4.0 & Sitasi Lintas-Vault

- **Status:** Accepted / Partial
- **Tanggal:** 2026-11-20

### Konteks Masalah
Publikasi pengetahuan membutuhkan kontrol granular baik per Vault maupun per Folder-Node/File-Node disertai atribusi ilmiah yang jelas.

### Keputusan yang Diambil
Menyatukan Publish (AS lens, WITH reach/license/citation/fork) dan Give Access (AS role, WITH scope/CRUD/time-window) di Vault dan Node override dalam .sidra/config.json serta RLS SQL, dengan default CC BY-SA 4.0.

### Konsekuensi & Verifikasi
Vault privat tetap dapat menerbitkan catatan pilihan secara aman sambil menjaga integritas sitasi.
