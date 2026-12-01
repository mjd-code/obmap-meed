---
title: "ADR-0022: Domain API Facades, 3-Tier Runtime & Core Absorption"
status: done
updated: 2026-11-22
summary: Menstandarkan @sidra/sdk v1 berbasis Domain API Facades (app.*), runtime keamanan 3-tier, Safe Mode, dan alur Core Absorption plugin komunitas ke internal.
---

# ADR-0022: Domain API Facades, 3-Tier Runtime & Core Absorption

- **Status:** Accepted / Implemented (`v0.0.13`–`v0.0.14`; pembersihan `corePlugins.ts` & relokasi `app.storage` di Fase 1 per ADR-0026 & ADR-0029)
- **Tanggal:** 2026-11-21

### Konteks Masalah
`pluginRegistry.ts` saat ini baru berupa loader komponen internal tanpa batas domain, pemeriksaan izin, ataupun mekanisme pembersihan memori. Agar ekosistem komunitas dapat membangun plugin secara aman sekaligus memungkinkan tim inti mengadopsi plugin terbaik ke produk resmi tanpa menulis ulang, diperlukan kontrak SDK yang tegas.

### Keputusan yang Diambil
1. **Stable Domain API Facades (`app.<domain>`):** Seluruh ekstensi berinteraksi eksklusif lewat paket kontrak `src/sdk/` (`@sidra/sdk` v1) — mencakup `app.vault`, `app.workspace`, `app.editor`, `app.graph`, `app.metadata`, `app.appearance`, `app.commands`, `app.settings`, `app.events`, `app.vcs`, dan `app.storage` — tanpa akses langsung ke store Zustand atau klien Supabase.
2. **Runtime Keamanan 3-Tier:**
   - **Tier 0 (Declarative):** Tema, Font Pack, CSS Snippet, Preset, YAML Schema, Icon Pack (nol JavaScript; aman dijalankan hingga rute publik `/:username`).
   - **Tier 1 (Sandboxed):** Default plugin komunitas JS — logika berjalan di Web Worker RPC terisolasi, sedangkan UI dirender melalui Declarative UI Schema native Sidra atau `<iframe sandbox="allow-scripts">` dengan jembatan token `--sidra-*`.
   - **Tier 2 (Trusted In-Process):** Hanya untuk Core Plugins, Verified Audited Plugins, dan Local Dev Sideload Mode (dengan peringatan eksplisit) guna memasang `CodeMirror 6` `ViewPlugin` dan pass render `Canvas2D`.
3. **Resiliensi & Auto-Disposal:** Validasi `manifest.json` dengan Zod, Capability Permission Broker, lifecycle `Component`/`Disposable` otomatis saat unload/ganti vault, Safe Mode 1-klik, Error Boundary per permukaan UI, serta Crash Quarantine otomatis.
4. **Core Absorption & Dogfooding:** Fitur modular Sidra (`backlinks`, `vcs`, `deep-explorer`, `mindmap-solver`, `outline`, `theme-studio`) dibangun sebagai First-Party Core Plugins di atas `@sidra/sdk` yang sama, memakai standar lisensi SPDX + field `contributes` & `attribution`, dengan jalur promosi `Local Sideload -> Community Directory -> Sidra Verified -> Core Adopted`.

### Konsekuensi & Verifikasi
- API komunitas terjaga stabil lintas rilis minor dan adopsi plugin komunitas menjadi Core Plugin cukup dilakukan via audit izin + pemindahan ke bundel `first-party`.
- Diverifikasi pada Fase 0C (`v0.0.13`–`v0.0.14`) melalui uji kontrak `app.*`, uji isolasi permission/disposal/safe-mode, serta 1 template plugin komunitas referensi.
