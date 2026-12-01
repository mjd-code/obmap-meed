---
title: Cloud Sync, Offline Queue & PWA
status: done
updated: 2026-11-22
summary: Sinkronisasi cloud Supabase, antrean mutasi offline, perbaikan shortcut PWA, dan kewajiban test suite khusus domain sync.
domain: sync
phases: ["0A", "0D", "1D"]
code:
  - src/domains/sync/SyncOrchestrator.tsx
  - src/domains/sync/shared/api/SyncCoordinator.ts
  - src/domains/sync/shared/api/SyncEngine.ts
  - src/domains/sync/shared/api/syncQueue.ts
  - src/domains/sync/shared/stores/useOfflineStore.ts
  - vite.config.ts
tests:
  - src/domains/sync/__tests__/SyncQueueEngineAndOfflineStore.test.ts
decisions:
  - "0004"
  - "0017"
  - "0029"
---

# Cloud Sync, Offline Queue & PWA

Layanan sinkronisasi memastikan penyuntingan berjalan *zero-latency* secara offline dengan antrean persisten (`syncQueue.ts`) dan rekonsiliasi otomatis ke Supabase saat jaringan aktif, disertai dukungan PWA installable.

### Current Reality vs Target Gap (`v0.2.0`)
- **Sudah Diperbaiki & Terverifikasi:** Shortcut PWA `/vaults` di `vite.config.ts` mengarah ke `/profile?tab=vaults` dengan Workbox `pages-cache` (`/editor|/profile|/explore|/install|/404`) (Fase 1A `v0.1.8`), dan suite unit test `src/domains/sync/__tests__/SyncQueueEngineAndOfflineStore.test.ts` menguji `syncQueue`, `useOfflineStore`, dan conflict copies di `SyncEngine` (Fase 1D `v0.2.0`).
- **Celah Terbuka:** None (`AC-1` s.d. `AC-4` terpenuhi).

### Acceptance Criteria

1. `AC-1`: Saat jaringan terputus, mutasi catatan tetap tersimpan lokal dan masuk antrean idempoten tanpa kehilangan data.
2. `AC-2`: Saat jaringan kembali aktif, `SyncEngine` merekonsiliasi antrean ke Supabase secara aman sesuai RBAC.
3. `AC-3`: Pengguna mendapat umpan balik status sinkronisasi (`idle`, `saving`, `saved`, `offline`, `error`) di StatusBar.
4. `AC-4`: Manifest PWA menunjuk ke rute valid (`/profile?tab=vaults`) dan suite `src/domains/sync/__tests__/` lulus 100%.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menandai `sync.md` sebagai `done` tanpa file test nyata di `src/domains/sync/__tests__/`.

### Code Anchors

- `src/domains/sync/shared/api/SyncCoordinator.ts`, `SyncEngine.ts`, & `syncQueue.ts` — Koordinator sync & antrean mutasi offline.
- `src/domains/sync/components/SyncStatusIndicator.tsx` — Indikator status di StatusBar.
- `vite.config.ts` — Konfigurasi VitePWA & Workbox caching.
