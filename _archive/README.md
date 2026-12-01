---
title: Sidra Central Cold Archive (_archive/)
status: done
updated: 2026-11-21
summary: Pusat penyimpanan terpusat (L3 Cold Archive) untuk dokumentasi lama, referensi kode beku, domain legacy, skrip migrasi historis, dan skema pra-cutover.
---

# Sidra Central Cold Archive (`_archive/`)

Direktori **`_archive/`** di root repositori adalah **arsip dingin terpusat (Lapis L3)** Sidra. Seluruh artefak historis, kode referensi yang dibekukan, domain *legacy* yang telah digantikan, dan skrip sekali pakai dikonsolidasikan di sini agar `src/`, `docs/`, `scripts/`, dan root tetap bersih.

### Struktur Direktori Sentral

| Lokasi | Isi | Pengganti / Tujuan Aktif |
| :--- | :--- | :--- |
| `_archive/docs/v1/` | 68 dokumen v1 & 7 SQL pra-cutover | `docs/` (Docs v2 4-lapis) & `supabase/migrations/00000000000000_sidra_v0_baseline.sql` |
| `_archive/src/prototype/` | Prototipe `three-pillar/` & `snapshots/` (dibekukan pra-Stage 02) | `src/domains/` + spec `docs/2-specs/{settings-hub,deep-explorer,workspace-modes,sidra-config,academy,explore,ai}.md` |
| `_archive/src/domains/public-reader/` | Domain duplikat pembaca publik lama | `src/domains/community/` & `src/pages/PublicReader.tsx` |
| `_archive/scripts/wave-migration/` | 13 skrip Python restrukturisasi wave + `main.py` | `scripts/docs/*` & `scripts/version/*` |
| `_archive/drizzle/` | Konfigurasi & migrasi Drizzle lama | `supabase/migrations/00000000000000_sidra_v0_baseline.sql` |
| `_archive/MIGRATION-MAP.md` | Peta pelacakan 100% seluruh item terarsip | Diverifikasi oleh `npm run docs:check` |

### Empat Aturan Utama `_archive/`

1. **Read-Only & Cold (L3):** Agen AI **dilarang membaca rutin** isi `_archive/` kecuali diminta eksplisit oleh pengguna (hemat token), dan seluruh jalur `_archive/` dilindungi dari mutasi `npm run rebrand`.
2. **Terisolasi dari Build, Lint & Test Aktif:** Dikecualikan di `eslint.config.js`, `vitest.config.ts`, serta berada di luar `src/` (`tsconfig.app.json`) sehingga tidak masuk ke *bundle* produksi.
3. **100% Terlacak (*Traceable*):** Setiap berkas v1 dan setiap direktori terarsip wajib terdaftar di [`_archive/MIGRATION-MAP.md`](MIGRATION-MAP.md) dan lolos `npm run docs:check`.
4. **Prosedur Mengarsipkan Item Baru di Masa Depan:**
   - Pindahkan dengan menjaga riwayat Git: `git mv <jalur-lama> _archive/<kategori>/<nama>`
   - Hapus *import*, rute (`src/App.tsx`), atau konfigurasi aktif yang masih menunjuk ke jalur lama.
   - Catat asal dan penggantinya di [`_archive/MIGRATION-MAP.md`](MIGRATION-MAP.md).
   - Jalankan `npm run verify` dan `npm run build` sebelum *ship*.
   - *(Catatan: untuk eksperimen Git branch `exp/*` yang batal dan tidak jadi di-merge ke `main`, cukup gunakan `npm run exp:abort -- --archive` agar tersimpan ringan sebagai Git tag `archive/exp-<slug>`.)*
