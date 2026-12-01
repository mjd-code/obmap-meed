---
title: "ADR-0004: Isolasi Strategi Penyimpanan Multi-Driver (FS / IDB / Cloud)"
status: done
updated: 2026-11-20
summary: Memisahkan driver File System Access API, IndexedDB, dan Cloud Supabase di balik IVaultStorageDriver untuk kedaulatan local-first.
---

# ADR-0004: Isolasi Strategi Penyimpanan Multi-Driver (FS / IDB / Cloud)

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Aplikasi pengetahuan harus menjamin catatan lokal tetap gratis dan terisolasi di perangkat pengguna tanpa risiko bocor ke database cloud.

### Keputusan yang Diambil
Menerapkan kontrak abstrak IVaultStorageDriver.ts yang memisahkan FileSystemService (folder lokal .md + .sidra/), IndexedDbVaultDriver (cache browser), dan CloudVaultService (Postgres + private bucket vault-media).

### Konsekuensi & Verifikasi
Kedaulatan plaintext .md dan privasi mutlak terjamin; perpindahan strategi penyimpanan memerlukan aksi migrasi eksplisit oleh pengguna.
