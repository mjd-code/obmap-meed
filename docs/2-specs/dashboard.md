---
title: Owner Dashboard & Vault Portfolio Hub (/profile)
status: partial
updated: 2026-11-24
summary: Kokpit pemilik di /profile & /@:username, Mode Starters, serta komponen bersama <VaultPortfolioGrid /> untuk Profile & Workspace Settings vault_overview (5D, 5F).
domain: dashboard
phases: ["0D", "1C", "4B", "5D", "5F"]
code:
  - src/App.tsx
  - src/domains/dashboard/DashboardOrchestrator.tsx
  - src/domains/dashboard/shared/hooks/useDashboardVaultController.ts
  - src/domains/dashboard/shared/hooks/useDashboardVaultActions.ts
  - src/domains/dashboard/shared/hooks/useDashboardTelemetry.ts
  - src/domains/dashboard/shared/utils/dashboardTelemetry.ts
  - src/domains/dashboard/shared/utils/dashboardVaultMerge.ts
  - src/domains/dashboard/shared/utils/presetVaultSeeder.ts
  - src/domains/dashboard/components/ProfileCreatorDashboardStrip.tsx
  - src/domains/dashboard/components/DashboardVaultPortfolioPanel.tsx
  - src/domains/dashboard/components/DashboardVaultCard.tsx
  - src/domains/dashboard/components/DashboardQuickCreatePresetDialog.tsx
  - src/domains/dashboard/components/DashboardModalsHost.tsx
  - src/domains/community/components/OwnerMyLearningPanel.tsx
tests:
  - src/domains/dashboard/__tests__/UnifiedProfileDashboardHub.test.tsx
  - src/domains/community/__tests__/Fase4BDiscoveryTopicHubCiteAndReader.test.tsx
decisions:
  - "0008"
  - "0024"
  - "0027"
  - "0033"
---

# Owner Dashboard & Vault Portfolio Hub (`/profile` & `/@:username`)

Domain **`src/domains/dashboard/`** menyediakan kokpit pemilik di dalam **Unified Profile Hub (`/@:username` & `/profile`)**, menjaga TopBar global tetap bersih pada 3 pilar (`Explore | Profile | Editor`), dan menghubungkan **Mode Starters (`Freeform`, `Atlas`, `Studio`, `Study`)** dengan pengelola seluruh scope Vault (*All · Public · Shared · Private & Local*).

### Status Implementasi (`Fase 0D + 1C + 4B` · Selesai)
- `DashboardOrchestrator.tsx` terpisah bersih dari panel `Views` SVG statis pasca Fase `1C`, dilengkapi Zone 2 `ProfileCreatorDashboardStrip.tsx`, Tab `Vaults` penuh (`DashboardVaultPortfolioPanel.tsx`), dialog konfirmasi aman tanpa `window.confirm()`, `outgoingLinksCount` jujur pada `dashboardTelemetry.ts`, lazy Vault Starters (`2B`), serta wiring Owner `My Learning` nyata (`OwnerMyLearningPanel.tsx` untuk `course_enrollments`, `learner_progress`, dan status `Mentor` *read-only* di Fase `4B`). Seluruh komponen berada pada `<= 300` LOC.

### Acceptance Criteria

1. `AC-1`: `DashboardOrchestrator.tsx` mengarahkan `/profile` ke `/@:username` (atau menampilkan Local Owner Hub bila offline/tanpa handle) sambil mempertahankan TopBar 3 pilar.
2. `AC-2`: Zone 2 Creator Cockpit Strip dan aksi CRUD Vault (`Create`, `Rename`, `Delete`, `Backup`, `Export`) hanya muncul bagi Owner dan tersembunyi mutlak pada mode Visitor / *Preview as Visitor*.
3. `AC-3`: Peluncur **Mode Starters (`Freeform`, `Atlas`, `Studio`, `Study`)** membuat Vault baru dengan `.sidra/config.json` Schema v4 + `.sidra/templates/` bawaan tanpa menimpa preferensi User Scope A.
4. `AC-4`: Seluruh KPI pada Creator Cockpit Strip bersumber dari data vault/sync nyata tanpa angka placeholder.
5. `AC-5`: **Shared `<VaultPortfolioGrid />` & Full i18n (`5D`, `5F`):** Daftar portfolio vault simetris (cari, filter scope, sortir, Grid/List, pin, `<ConfirmDestructiveDialog />`) dipakai bersama di `vault_overview` & `/@:username?tab=vaults` dengan terjemahan penuh `en`/`id`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** memakai `window.confirm()`, `alert()`, atau duplikasi visualisasi SVG statis di dashboard.
- **DILARANG** membundel seed vault teks besar secara statis di main entry chunk.

### Code Anchors

- `src/domains/dashboard/DashboardOrchestrator.tsx` — Entry `/profile`.
- `src/domains/dashboard/components/ProfileCreatorDashboardStrip.tsx` — Zone 2 Owner KPI & Mode Starters.
- `src/domains/dashboard/components/DashboardVaultPortfolioPanel.tsx` & `DashboardVaultCard.tsx` — Pengelola repositori multi-vault Owner.
- `src/domains/dashboard/shared/hooks/useDashboardVaultController.ts` & `presetVaultSeeder.ts` — Controller CRUD vault & starter builder.
