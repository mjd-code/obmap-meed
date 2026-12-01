---
title: Vault Storage & Local-First Drivers
status: done
updated: 2026-11-24
summary: Isolasi driver penyimpanan multi-strategi (FS Access, IndexedDB, Cloud, Export/Import) dengan kedaulatan plaintext .md, .sidra/, & sinkronisasi node_type hierarkis (5E).
domain: vault
phases: ["0A", "0C", "1A", "5E"]
code:
  - src/domains/vault/VaultOrchestrator.tsx
  - src/domains/vault/components/VaultStorageSelector.tsx
  - src/domains/vault/shared/hooks/useVaultStorageSelectorController.ts
  - src/domains/vault/shared/api/VaultManager.ts
  - src/domains/vault/shared/api/FileSystemService.ts
  - src/domains/vault/shared/api/VaultStorage.ts
  - src/domains/vault/shared/api/VaultFileWriter.ts
  - src/domains/vault/shared/api/IndexedDbVaultDriver.ts
  - src/domains/vault/shared/api/ImportExportService.ts
  - src/domains/vault/shared/utils/idealWorkingVaultsMeta.ts
tests:
  - src/domains/vault/__tests__/VaultManager.test.ts
  - src/domains/vault/__tests__/ImportExportService.test.ts
  - src/domains/vault/__tests__/DataDurabilityAndWriteQueue.test.tsx
decisions:
  - "0004"
  - "0017"
  - "0026"
  - "0033"
---

# Vault Storage & Local-First Drivers

Seluruh catatan dan folder berada dalam kendali pemiliknya sebagai berkas Markdown (`.md`) + YAML Frontmatter. Penyimpanan lokal berjalan gratis selamanya tanpa wajib akun cloud.

### Strategi Penyimpanan
1. **File System Access API (`FileSystemService.ts`):** Membaca/menulis langsung Folder & Note `.md`, media, dan bundel `.sidra/` (termasuk `.sidra/templates/` pada Fase 2) di disk lokal pengguna.
2. **IndexedDB (`IndexedDbVaultDriver.ts`, `VaultStorage.ts`, `SidraAssetsDB`):** Persistensi lokal lintas peramban dan cache offline PWA memakai namespace kanonik `SidraConfigDB`, `SidraAssetsDB`, dan `sidra.activeVaultId`.
3. **Cloud Vault Driver (`CloudVaultService.ts`):** Sinkronisasi terotorisasi ke Postgres & bucket privat `vault-media`.
4. **Import & Export (`ImportExportService.ts`):** Mendukung impor/ekspor arsip folder `.md` dan bundel `.zip`, disertai pemuatan *Vault Starters* secara lazy-loaded (Fase 1A `v0.1.8`).

### Acceptance Criteria

1. `AC-1`: Pembuatan, pengubahan nama, perpindahan, dan penghapusan vault selalu menjaga konsistensi `sidra.activeVaultId`.
2. `AC-2`: Vault lokal murni (`local_only`) tidak pernah mengirim payload catatan ke server tanpa persetujuan `cloudSync`.
3. `AC-3`: Ekspor/impor ZIP menjaga hierarki folder, frontmatter YAML, dan Vault Manifest `.sidra/config.json` tetap utuh.
4. `AC-4`: **Hierarchical Node Sync (`5E`):** Sinkronisasi cloud ke `public.notes` mempertahankan `local_node_id`, `node_type` (`folder|file|media|pdf`), `parent_note_id`, & `depth` top-down tanpa menimpa catatan bernama sama di folder berbeda.
5. `AC-5`: **Write Durability (`v0.5.8`):** `saveFile`/`saveVault` memakai antrean berurutan per berkas/vault (`writeChains`) dengan snapshot `(path, content)` imutabel; flush pada `blur`/`visibilitychange`/`beforeunload`; StatusBar menampilkan mode penyimpanan jujur (Disk vs Browser Storage).

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** memanggil `getPublicUrl` untuk aset privat `vault-media` atau mengirim isi vault `local_only` ke cloud tanpa izin eksplisit.

### Code Anchors

- `src/domains/vault/components/VaultStorageSelector.tsx` & `useVaultStorageSelectorController.ts` — Dialog pemilih driver storage (`Folder` vs `Cloud`, dirapikan di Fase 1A `v0.1.8`).
- `src/domains/vault/shared/api/VaultManager.ts` — Orkestrator multi-vault dan lifecycle storage.
- `src/domains/vault/shared/api/FileSystemService.ts` — Driver FS Access API ke folder disk.
- `src/domains/vault/shared/api/ImportExportService.ts` — Utilitas ekspor & impor vault.
- `src/domains/vault/shared/utils/idealWorkingVaultsMeta.ts` — Metadata ringan *Vault Starters* untuk pemuatan lazy-load (`v0.1.8`).
