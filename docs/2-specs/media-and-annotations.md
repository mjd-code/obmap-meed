---
title: Multi-Format Media Viewers, Companion Notes & Deep Anchors
status: done
updated: 2026-11-23
summary: Arsitektur 4-lapis untuk PDF, EPUB, Audio, Video, dan Gambar dengan file asli utuh, Companion .md Note, deep anchors, derived index Scope C, dan lazy viewer pada Fase 5A (v0.5.0).
domain: vault
phases: ["5A"]
depends_on: ["docs/2-specs/vault-storage.md", "docs/2-specs/sidra-config.md"]
code:
  - src/domains/vault/shared/api/VaultMediaStorageService.ts
  - src/domains/vault/shared/utils/mediaDeepAnchors.ts
  - src/domains/vault/shared/utils/epubArchiveParser.ts
  - src/domains/vault/shared/api/SidraAssetsDB.ts
  - src/domains/metadata/shared/api/MetadataCache.ts
  - src/domains/graph/components/GraphNodeMediaPreview.tsx
  - src/domains/graph/components/viewers/LazyPdfViewer.tsx
  - src/domains/graph/components/viewers/LazyEpubViewer.tsx
  - src/domains/graph/components/viewers/LazyAudioVideoViewer.tsx
  - src/domains/graph/components/viewers/LazyImageRegionViewer.tsx
tests:
  - src/domains/vault/__tests__/Fase5AMedia4LayerAndAnchors.test.tsx
decisions:
  - "0004"
  - "0026"
  - "0031"
---

# Multi-Format Media Viewers, Companion Notes & Deep Anchors (Fase 5A · `v0.5.x`)

Sidra mendukung PDF, EPUB, audio, video, dan gambar sambil menjaga kompatibilitas plaintext `.md` dan alur AI/LLM agentik melalui **4 lapisan terpisah** ([ADR-0031](../3-architecture/decisions/0031-multiformat-companion-annotations-and-self-directed-learning.md)):

1. **Source Sovereignty:** Berkas biner asli tidak pernah dimodifikasi; di cloud tersimpan di bucket privat `vault-media` (`<user_uuid>/...`).
2. **Companion `.md` Note:** File `.md` pendamping menyimpan ringkasan, YAML sumber, kutipan, dan `[[wikilinks]]` ke graf pengetahuan.
3. **Stable Deep Anchors:** Tautan langsung ke `#page=N` (PDF), EPUB CFI, `#t=MM:SS` (audio/video), dan `#xywh=` (area gambar), kompatibel dengan skema W3C Web Annotation.
4. **Scope C Derived Index & Lazy Viewers:** Indeks teks ekstrak, transkrip, dan OCR hidup di `SidraAssetsDB` (`derived_media_index`), sementara komponen viewer berat dimuat malas (*lazy-loaded*).

### Acceptance Criteria

1. `AC-1`: Berkas PDF, EPUB, audio, video, dan gambar asli tetap utuh tanpa mutasi paksa; akses cloud `vault-media` wajib di `<user_uuid>/...` via `createSignedUrl`.
2. `AC-2`: Pengguna dapat membuat *Companion `.md` Note* dari sorotan/bookmark media dengan deep anchor standar (`#page=`, CFI, `#t=`, `#xywh=`) yang dapat disitasi lewat `[[wikilinks]]` maupun lintas-vault.
3. `AC-3`: Teks hasil ekstraksi/indeks pencarian media disimpan eksklusif pada Scope C (`SidraAssetsDB` `derived_media_index`), tanpa mengotori `.sidra/config.json` v4 maupun menyuntikkan blob biner ke `.md`.
4. `AC-4`: Seluruh viewer media dimuat via *dynamic import* terpisah sehingga ukuran entry JS produksi tetap `< 350 KB` dan tidak membebani `Interface Profile: Minimal`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** memakai `getPublicUrl` untuk aset media vault privat atau menyimpan teks hasil OCR/transkrip massal di `.sidra/config.json`.
- **DILARANG** mem-bundle library parser PDF/EPUB ke chunk entry utama.

### Code Anchors

- `src/domains/graph/components/GraphNodeMediaPreview.tsx` — Pratinjau media node kanvas (titik awal ekstensi viewer lazy).
- `src/domains/vault/shared/api/SidraAssetsDB.ts` — Penyimpanan biner lokal dan host store Scope C `derived_media_index` (target Fase 5).
- `src/domains/metadata/shared/api/MetadataCache.ts` — Penghubung Companion `.md` Note & anchor tautan ke graf pengetahuan.
