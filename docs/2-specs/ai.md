---
title: Native BYO-AI, Local AI & Citation RAG (Fase 7A)
status: idea
updated: 2026-11-24
summary: Integrasi AI lokal-pertama (Ollama, WebLLM), BYO-AI Keys, Local RAG + Whisper/OCR di atas Scope C derived_media_index, Zotero .bib/@citekey, & 3 persona epistemik pada Fase 7A (v0.9.0).
domain: metadata
phases: ["7A"]
depends_on: ["docs/2-specs/media-and-annotations.md", "docs/2-specs/learning-tools.md"]
code:
  - src/domains/metadata/MetadataOrchestrator.tsx
  - src/domains/metadata/shared/api/MetadataCache.ts
tests:
  - "none: idea phase scheduled for Fase 7A (v0.9.0)"
decisions:
  - "0017"
  - "0026"
  - "0031"
  - "0032"
  - "0034"
---

# Native BYO-AI, Local AI & Citation RAG (`Fase 7A` · `v0.9.0` Final Stage)

Asisten riset dan belajar berjalan lokal di perangkat (**Ollama** / **WebLLM**) atau memakai **BYO-AI Provider Key (`BYOK`)** di Scope A (`UserPreferencesStore`) — terpisah tegas dari Personal Access Token External API (`v0.7.0`) dan dijadwalkan pada tahap akhir sebelum Commercial GA (`ADR-0034`).

### Pilar Kemampuan (`v0.9.0`)
1. **Local-First AI Providers:** Pilihan `ollama`, `webllm`, dan `byok` dengan persona riset (*Academic Editor*, *Socratic Reviewer*, *Concise Summarizer*).
2. **Epistemic Coach Personas (`ADR-0032`):** **`Feynman Coach`** (umpan balik otomatis *Strong Points*, *Blind Spots*, & *Gentle Checks*), **`Stress-Test Challenger`** (uji *far transfer* menggeser 1–2 variabel kondisi), dan **`Serendipity Analogist`** (kartu analogi lintas-disiplin di jeda alami).
3. **Local RAG, Whisper, OCR & Zotero:** Tanya-jawab di atas `.md`, *Companion Notes*, & Scope C `derived_media_index` (Whisper audio/video + OCR gambar/PDF), serta impor `.bib` / autocomplete `@citekey` di CM6.

### Acceptance Criteria

1. `AC-1`: Saat mode `ollama` atau `webllm` aktif, tidak ada konten catatan maupun media yang dikirim ke API cloud eksternal.
2. `AC-2`: Saran AI hanya dimasukkan ke catatan setelah konfirmasi eksplisit pengguna (*human-in-the-loop*).
3. `AC-3`: Kredensial BYO-AI Provider disimpan terpisah dari Vault Manifest `.sidra/config.json` v4 (tidak pernah ikut ter-fork) dan terpisah dari External API PAT.
4. `AC-4`: Ekstraksi Whisper/OCR memperbarui Scope C `derived_media_index` (tanpa mutasi paksa `.md`), dan `@citekey` terhubung ke metadata impor `.bib`/Zotero.
5. `AC-5`: Persona `Feynman Coach`, `Stress-Test Challenger`, dan `Serendipity Analogist` beroperasi lokal-pertama / BYOK di atas catatan `.md` & graf pengetahuan dengan persetujuan eksplisit pengguna.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menyimpan kunci rahasia BYO-AI di dalam `.sidra/config.json` portabel vault.
- **DILARANG** merilis umpan balik AI *Feynman* / *Stress-Test* / *Serendipity* berbasis aturan *mock* atau teks statis sebelum provider Local AI nyata aktif pada `v0.9.0`.

### Code Anchors
- `src/domains/metadata/MetadataOrchestrator.tsx` — Entry domain metadata & indeks catatan.
- `src/domains/metadata/shared/api/MetadataCache.ts` — Fondasi indeks metadata dan tautan lintas catatan untuk Local RAG.
