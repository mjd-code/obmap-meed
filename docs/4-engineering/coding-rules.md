---
title: Coding Rules & Sepuluh Invariant Arsitektur Sidra
status: done
updated: 2026-11-22
summary: Sepuluh aturan arsitektur wajib TypeScript, React, Zustand, Canvas2D, 4-Scope Config, Supabase, @sidra/sdk, English-first i18n, HelpHint, dan Zero Theater.
---

# Aturan Penulisan Kode & Invariant Arsitektur

Seluruh perubahan di `src/` dan `supabase/` wajib mematuhi **10 Invariant Wajib** berikut tanpa pengecualian:

### Sepuluh Invariant Wajib

1. **Zero Feature Deletion:** Jangan menghapus paket, berkas aktif, atau fitur tanpa instruksi eksplisit atau rencana konsolidasi yang disetujui di blueprint.
2. **Deterministic Graph Solvers:** Hanya `free-force` yang menjalankan simulasi D3 kontinu; seluruh solver terstruktur (`mindmap`, `org-chart`, `timeline`, `fishbone`, `argument-map`, `skill-tree`) wajib deterministik dengan `fx`/`fy` terkunci (`layoutCategory.ts`).
3. **Pure Zustand Actions:** Mutasi state workspace menggunakan pure action functions, bukan React Context Provider; hormati batas modul domain dan hindari siklus impor timbal-balik antar domain (`ADR-0029`).
4. **Database Migrations & Explicit GRANT:** Jangan pernah mengubah `00000000000000_sidra_v0_baseline.sql`. Skema baru ditambahkan lewat migrasi kronologis `YYYYMMDDHHMMSS_<nama>.sql` di `supabase/migrations/` dengan `GRANT` eksplisit ke `authenticated` dan `service_role` serta RLS simetris dengan `policyEngine.ts`.
5. **Private Storage Buckets:** File pada bucket `vault-media`, `avatars`, dan sinkronisasi font privat opsional wajib disimpan di folder `<user_uuid>/...` dan diakses eksklusif via `createSignedUrl` (dilarang `getPublicUrl`).
6. **Isolated Frontmatter & 4-Scope Separation:** Badan Markdown CM6 tetap bersih; YAML disunting melalui `EditorPropertiesPanel.tsx`. Pisahkan tegas **Scope A User Prefs** (tema, font, a11y, chrome, hotkeys, `locale` `en|id`) dari **Scope B Vault Manifest `.sidra/config.json` v4** (kontrak vault portabel), **Scope C Volatile/PluginKV** (`.sidra/workspace-state.json`, `.sidra/mindmap-layout.json`, `SidraAssetsDB`), dan **Scope D Server RLS** (`ADR-0026`).
7. **Headless Controller (`<= 300` baris JSX):** Komponen UI `.tsx` non-vendor (>300 baris atau >3 stores) wajib dipisah menjadi `<Domain>Orchestrator.tsx`, pure view `.tsx` (`<= 300` LOC), dan `shared/hooks/use<Feature>Controller.ts`.
8. **Single Source of Truth & Unidirectional Sync:** Dilarang menduplikasi state store ke `useState` lokal atau membuat siklus `useEffect` dua arah; gunakan selector Zustand dan `prevPropRef` guard.
9. **Hierarchical Store Bridge:** *Per-leaf store* (`LeafGraphConfigStore`, `LeafGraphInteractionStore`) menerapkan *Write-Through & Broadcast Bridge* ke store globalnya.
10. **Canvas2D Frame Invalidation, Batas SDK & Identitas Tunggal:** Setiap mutasi visual atau pemuatan font pada kanvas statis (`cooldownTicks === 0`) wajib memanggil `graphRef.current?.refresh?.()` (dan `view.requestMeasure()` pada CM6). Ekstensi & First-Party Core Plugins wajib berinteraksi eksklusif melalui `@sidra/sdk` (`app.*`) tanpa mengimpor store Zustand/Supabase langsung, serta bebas istilah terlarang ([`glossary.md`](../1-product/glossary.md)).

### Standar UI, English-First i18n & Zero Theater

- **Token Wajib:** Gunakan kelas tipografi **`sidra-text-*`** dan token warna semantik 3-tier **`--sidra-*`** (`bg-surface`, `text-success`, `text-warning`, `text-danger`) — **DILARANG** memakai token lama maupun ukuran arbitrer `text-[Npx]`.
- **English-First i18n & `<HelpHint />`:** Seluruh teks UI baru dan hasil refactor wajib masuk kamus bertipe ketat (`en` default + `id` toggle). Setiap tombol ikon wajib memiliki `aria-label` + `<Tooltip>`, dan setiap kontrol konseptual baru wajib dilengkapi `<HelpHint />`.
- **Zero Theater Rule:** Dilarang memakai ilustrasi SVG statis untuk menggantikan fitur visualisasi data, menanam metrik/angka placeholder palsu, atau menambahkan kontrol UI mati (*dead toggle*).
- **Impor Antar-Modul:** Gunakan alias `@/` (`@/domains/*`, `@/global/*`, `@sidra/sdk`).
