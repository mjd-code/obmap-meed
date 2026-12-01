---
title: "ADR-0020: Token --sidra-*, Universal Font Engine & Theme Studio"
status: done
updated: 2026-11-22
summary: Membakukan token desain 3-tier --sidra-*, Font Engine offline/impor lokal berbasis FontFace API, Custom Theme Studio WCAG, dan CSS Tokenizer Sanitizer multi-snippet.
---

# ADR-0020: Token `--sidra-*`, Universal Font Engine & Theme Studio

- **Status:** Accepted / Implemented (`v0.0.11`; scope penyimpanan dipindah ke User Preferences Scope A di Fase 1 per ADR-0026)
- **Tanggal:** 2026-11-21

### Konteks Masalah
Pemanggilan Google Fonts eksternal di `index.html` gagal saat offline, beberapa opsi font dropdown tidak termuat, kustomisasi warna hanya membuka 9 token, sanitizer regex menolak aturan `@media`/`@container` serta multi-snippet, dan penamaan CSS token lama masih menyimpan jejak pra-Sidra sebelum pembukaan SDK publik.

### Keputusan yang Diambil
1. **Clean-Cut Token `--sidra-*` (3-Tier):** Membakukan variabel CSS `--sidra-*` dan utilitas `sidra-text-*` (menggantikan seluruh token CSS legacy pada Fase 0C tanpa kompromi kompatibilitas lama) dalam 3 tier: *Tier 1* palet inti & status semantik, *Tier 2* token granular chrome (TopBar, Ribbon, Sidebar, TabStrip, Editor, StatusBar, Graph Canvas), dan *Tier 3* override preset.
2. **Universal Font Engine:** Membundel core `.woff2` offline-ready (`Inter`, `Plus Jakarta Sans`, `Newsreader`, `Source Serif 4`, `JetBrains Mono`, `Fira Code`, `OpenDyslexic`) tanpa CDN wajib; mendukung impor font lokal (`.woff2`/`.ttf`/`.otf` `<= 5 MB`, validasi magic-bytes, content-addressed SHA-256 ke `.sidra/fonts/` & `SidraAssetsDB`, sync privat opsional via `createSignedUrl`); memuat melalui `FontFace` API + `document.fonts.ready` yang memicu `view.requestMeasure()` pada CM6 dan `graphRef.current?.refresh?.()` pada Canvas2D di 5 slot (`ui`, `prose`, `heading`, `mono`, `graph`).
3. **Theme Studio & Guardrail WCAG:** CRUD Custom Theme Presets, ekspor/impor `.sidra-theme.json`, Contrast Matrix Checker real-time (AA `>= 4.5:1`, AAA `>= 7:1`), 1-Click Auto-Fix Contrast, dan Colorblind Preview (`protanopia`/`deuteranopia`/`tritanopia`).
4. **CSS Tokenizer Sanitizer Multi-Snippet:** Mengganti regex rapuh dengan parser tokenizer ringan untuk `.sidra/snippets/*.css` yang mengizinkan `@media`, `@container`, `@supports`, serta `:root`/`.sidra-themed-root`, namun memblokir `@import`, `url(...)` eksternal, `javascript:`, `expression()`, dan `behavior:`.

### Konsekuensi & Verifikasi
- Tipografi, warna permukaan, dan aksesibilitas bekerja konsisten secara offline lintas DOM, CodeMirror 6, Reader, dan Canvas2D tanpa *cursor drift* maupun *layout shift*.
- Diverifikasi pada Fase 0C (`v0.0.11`) melalui uji kontras WCAG, uji tokenizer CSS, uji `FontFace` loader, serta cek visual browser.
