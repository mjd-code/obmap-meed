---
title: "ADR-0031: Multi-Format Companion Notes, Typed Citations & Self-Directed Learning"
status: planned
updated: 2026-11-23
summary: Arsitektur 4-lapis media non-Markdown via Companion .md Note, Typed Semantic Citations & Topic Hub (Fase 4), Spaced Repetition Scope C, serta Web/Wikipedia Importer (Fase 5).
---

# ADR-0031: Multi-Format Companion Notes, Typed Citations & Self-Directed Learning

- **Status:** Accepted / Planned for Fase 4 (`v0.4.x`–`v0.5.0`), Fase 5 (`v0.5.x`), & Fase 6 (`v0.7.0`)
- **Tanggal:** 2026-11-23

### Konteks Masalah
Sidra bertumpu pada kedaulatan plaintext `.md` yang ramah AI/LLM agentik, namun riset akademik dan pemelajar otodidak/internet membutuhkan dukungan PDF, EPUB, audio, video, gambar, sitasi semantik antar-karya, *spaced repetition*, serta impor web/Wikipedia tanpa merusak portabilitas vault atau membengkakkan bundle awal.

### Keputusan yang Diambil
1. **Arsitektur 4-Lapis Multi-Format (Fase 5A · `v0.5.x`):**
   - *Source Sovereignty:* File asli PDF/EPUB/audio/video/gambar dibiarkan utuh di vault lokal atau bucket privat `vault-media` (`<user_uuid>/...`) diakses lewat `createSignedUrl` (**dilarang** `getPublicUrl`).
   - *Companion `.md` Note:* Setiap aset media dapat dipasangkan dengan `.md` pendamping berisi metadata YAML, sorotan, catatan, dan `[[wikilinks]]` sehingga tetap terbaca native oleh graf dan agen AI.
   - *Stable Deep Anchors:* Jangkar standar `#page=N` (PDF), EPUB CFI, `#t=MM:SS` (audio/video), dan `#xywh=` (region gambar), selaras W3C Web Annotation.
   - *Scope C Derived Index & Lazy Viewers:* Ekstraksi teks/transkrip/OCR disimpan di Scope C (`SidraAssetsDB` `derived_media_index`), tidak membebani `.md` atau `.sidra/config.json`; viewer berat di-*lazy-load* agar entry JS `< 350 KB`.
2. **Pengayaan Graf Pengetahuan Akademik (Fase 4 · `v0.4.x`–`v0.5.0`):**
   - `cross_vault_citations` membawa `relation_type` (`cites|supports|refutes|extends`) dan `context_excerpt`; `published_works` menyimpan snapshot versi abadi (`version_number`, `content_sha256`, permalink `/@handle/vault/note?v=1`).
   - Ditambah **Topic Hub** (`topic:<slug>`), **1-Click Cite This Work** (Sidra/APA/MLA/Chicago/BibTeX), serta `PublicReader` TOC mengambang & Local Mini-Graph.
3. **Self-Directed Learning OS (Fase 5C–5D) & AI/Zotero (Fase 6B `v0.7.0`):**
   - *Self-enroll* `course` publik, *Prerequisite Map* di `Canvas`, **Spaced Repetition (`Q :: A` / `{{cloze}}`)** di `.md` dengan jadwal FSRS/SM-2 eksklusif di Scope C (`spaced_repetition_state`, nol mutasi `.md`), Web Clipper & Wikipedia `CC BY-SA` Importer ber-YAML provenance, serta transkripsi Whisper lokal, OCR, dan impor Zotero `.bib` (`@citekey`) di `v0.7.0`.

### Konsekuensi & Verifikasi
- Menyatukan kemampuan media kaya, debat ilmiah terstruktur, dan perangkat belajar mandiri tanpa mencemari berkas `.md` maupun `Interface Profile: Minimal`.
