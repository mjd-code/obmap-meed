---
title: Dynamic Plans, Quotas & Billing (Fase 7B / Final Stage)
status: planned
updated: 2026-11-24
summary: Paket, entitlements, dan kuota server-side dinamis di DB (/admin) pada Fase 7B (v0.9.5) dengan Xendit/Midtrans lalu Stripe, serta non-destructive downgrade (Teamspaces di 6A).
domain: admin
phases: ["7B"]
code:
  - src/domains/admin/AdminOrchestrator.tsx
  - src/domains/admin/components/AdminHealthMetricsTab.tsx
  - src/domains/admin/shared/api/AdminService.ts
tests:
  - "none: billing gateway and DB plan_quotas scheduled for Fase 7B (v0.9.5 Final Stage)"
decisions:
  - "0009"
  - "0034"
---

# Dynamic Plans, Quotas & Billing (`Fase 7B` · `v0.9.5` Final Stage)

Model komersial Sidra aktif pada **Fase 7B (`v0.9.5`)** tepat sebelum Commercial GA (`v1.0.0`, `ADR-0034`), setelah Teamspaces (`6A`), API (`6B`), Hardening (`6D`), & Local AI (`7A`) siap. Seluruh harga, kuota, dan *entitlements* disimpan dinamis di Postgres DB dan dikelola dari `/admin`.

### Prinsip Komersial & Teknis
1. **Zero Hardcoded Prices/Quotas:** Klien dan Edge Functions wajib membaca tabel `plans`, `plan_entitlements`, dan `plan_quotas`; dilarang menanam nominal tarif atau batas kuota statis di kode TypeScript.
2. **Payment Gateway Prioritized:** Integrasi **Xendit / Midtrans** terlebih dahulu untuk pasar lokal, diikuti **Stripe** untuk pembayaran internasional.
3. **Local-First Forever Free:** Penyimpanan lokal (`FS Access API` + `IndexedDB`), identitas publik `/@:username`, sitasi, dan *Fork* terbuka gratis selamanya.
4. **Non-Destructive Downgrade:** Bila kuota cloud terlampaui saat langganan berakhir, sistem memberi masa tenggang 7 hari sebelum beralih ke mode `downgraded_readonly` tanpa pernah menghapus catatan user.

### Acceptance Criteria

1. `AC-1`: Perubahan tarif/kuota dari `/admin` langsung berlaku tanpa deploy ulang aplikasi frontend.
2. `AC-2`: Webhook pembayaran memvalidasi tanda tangan kriptografis sebelum mengaktifkan entitlement.
3. `AC-3`: Downgrade paket tidak pernah menghapus file `.md` atau riwayat versi yang sudah ada.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** mem-paywall penyimpanan lokal, sitasi, maupun Fork.

### Code Anchors

- `src/domains/admin/AdminOrchestrator.tsx` — Kokpit admin yang akan memuat manajemen paket Fase 6.
- `src/domains/admin/shared/api/AdminService.ts` — Layanan telemetri dan konfigurasi platform admin.
