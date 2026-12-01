---
title: Auth, RBAC Policy Engine & 3-Stage Release Gate
status: done
updated: 2026-11-24
summary: Autentikasi Supabase, Two-Layer RBAC PolicyEngine simetris dengan Postgres RLS (6 peran kolaborasi 5E & Study roles 6A), 3-stage release gate, dan administrasi /admin.
domain: auth
phases: ["0A", "0D", "1D", "5E", "6A"]
code:
  - src/domains/auth/AuthOrchestrator.tsx
  - src/domains/auth/shared/api/ReleaseStageService.ts
  - src/domains/auth/shared/api/policyEngine.ts
  - src/domains/auth/components/AuthProtectedRoute.tsx
  - src/domains/admin/AdminOrchestrator.tsx
  - src/domains/admin/components/AdminReleaseStageBar.tsx
tests:
  - src/domains/auth/__tests__/ReleaseStageAndPolicyEngine.test.ts
  - src/domains/admin/__tests__/AdminServiceAndGuard.test.tsx
decisions:
  - "0009"
  - "0017"
  - "0029"
  - "0033"
---

# Auth, Two-Layer RBAC & 3-Stage Release Gate

Sidra mengontrol peluncuran bertahap melalui **3-Stage Release Gate** dan menerapkan otorisasi **Two-Layer RBAC** (`PolicyEngine`) yang simetris dengan Postgres RLS.

### Tiga Tahap Rilis (`ReleaseStageService.ts`)
1. **`stage_1_partner`:** Akses tertutup via `partner_invitations` (kode undangan `SIDRA-*`) atau provisi `superadmin` di `/admin`.
2. **`stage_2_community_beta`:** Self-signup publik dengan status awal `pending_approval`; admin menyetujui akun per individu di `/admin`.
3. **`stage_3_commercial_ga`:** Registrasi terbuka otomatis `approved` dengan kuota paket dinamis dari database.

*(Catatan Hygiene Fase 1D `v0.2.0`: `AdminUserManagementTab.tsx` telah direfaktor menjadi `<= 300` LOC dan `src/domains/admin/__tests__/AdminServiceAndGuard.test.tsx` ditambahkan untuk memenuhi 100% domain test floor sesuai ADR-0029).*

### Acceptance Criteria

1. `AC-1`: `AuthProtectedRoute.tsx` memblokir akun `pending_approval` atau `suspended` menuju `/editor` dan `/profile` kecuali memiliki peran `superadmin`.
2. `AC-2`: `policyEngine.ts` mengizinkan atau menolak aksi berbasis peran vault/node dan stage rilis secara deterministik.
3. `AC-3`: Local override stage memakai kunci kanonik `sidra_release_stage_override`.
4. `AC-4`: Superadmin di `/admin` dapat beralih stage, mengelola antrean approval, dan menerbitkan kode undangan `SIDRA-*`.
5. `AC-5`: **Six DB Collaboration Roles (`5E`) & Deferred Study Roles (`6A`):** `vault_members` & Drawer `People & Links` hanya mengekspos 6 peran Postgres nyata (`viewer`, `commenter`, `contributor`, `editor`, `admin`, `guest`), sementara `student`/`teacher`/`institution_admin` menyusul di Teamspaces `6A`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** mengizinkan fail-open saat status approval user gagal dimuat.

### Code Anchors

- `src/domains/auth/shared/api/ReleaseStageService.ts` — Evaluator stage rilis dan manajemen undangan `SIDRA-*`.
- `src/domains/auth/shared/api/policyEngine.ts` — Evaluator izin RBAC klien simetris dengan Postgres RLS.
- `src/domains/auth/components/AuthProtectedRoute.tsx` — Penjaga rute terotorisasi.
- `src/domains/admin/components/AdminReleaseStageBar.tsx` — Kontrol stage di kokpit admin `/admin`.
