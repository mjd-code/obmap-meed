---
title: "ADR-0013: Brand Manifest Terpusat & Rebranding CLI Aman"
status: done
updated: 2026-11-20
summary: Memusatkan identitas merek Sidra pada brand.config.ts dengan override env/runtime dan alat CLI scripts/rebrand.ts ber-denylist.
---

# ADR-0013: Brand Manifest Terpusat & Rebranding CLI Aman

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Hardcode string produk di berbagai file HTML, manifest, dan service menghambat white-labeling dan konsistensi identitas.

### Keputusan yang Diambil
Mengelola DEFAULT_BRAND_MANIFEST (Sidra, sidra.app, .sidra, @sidra/sdk, SIDRA) pada src/global/config/brand.config.ts dengan sinkronisasi dokumen meta dan scripts/rebrand.ts.

### Konsekuensi & Verifikasi
Identitas produk dan white-label dapat dikonfigurasi dari satu titik tanpa menyentuh migrasi SQL atau arsip.
