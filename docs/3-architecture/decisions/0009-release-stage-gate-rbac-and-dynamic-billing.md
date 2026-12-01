---
title: "ADR-0009: ReleaseStageGate, Symmetric RBAC & Dynamic Billing"
status: partial
updated: 2026-11-20
summary: Menggunakan ReleaseStageGate 3 tahap, evaluator PolicyEngine simetris RLS, dan rencana kuota/tarif DB dinamis (Xendit/Midtrans -> Stripe).
---

# ADR-0009: ReleaseStageGate, Symmetric RBAC & Dynamic Billing

- **Status:** Accepted / Partial
- **Tanggal:** 2026-11-20

### Konteks Masalah
Peluncuran bertahap memerlukan kontrol pendaftaran yang dapat diubah tanpa deploy ulang, serta larangan konstanta tarif hardcode di klien.

### Keputusan yang Diambil
Mengimplementasikan ReleaseStageService (stage_1_partner, stage_2_community_beta, stage_3_commercial_ga) dan policyEngine.ts yang simetris dengan can_access_resource() di SQL. Pada Stage 3, harga dan kuota dibaca dinamis dari DB via /admin dengan prioritas gateway Xendit/Midtrans lalu Stripe.

### Konsekuensi & Verifikasi
Kontrol operasional dan keamanan akses konsisten dari klien hingga PostgreSQL.
