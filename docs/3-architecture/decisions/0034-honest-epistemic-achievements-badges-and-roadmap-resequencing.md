---
title: "ADR-0034: Honest Epistemic Achievements, Community Trophies & Final-Stage AI/Billing"
status: planned
updated: 2026-11-24
summary: Menetapkan sistem Epistemic Achievements anti-vanity berbasis provenance DB (Fase 5G) serta memindahkan Local AI (7A) & Dynamic Billing (7B) ke tahap paling akhir pra-GA v1.0.0.
---

# ADR-0034: Honest Epistemic Achievements & Final-Stage AI/Billing

- **Status:** Accepted / Planned (`Fase 5G` `v0.5.9` & `Fase 7` `v0.9.0`–`v1.0.0`)
- **Tanggal:** 2026-11-24

### Konteks Masalah
1. Penjadwalan awal menempatkan Billing & Teamspaces (`6A`) serta Local AI (`6B`) sebelum penyempurnaan fondasi UX, publikasi folder, i18n penuh, dan pengujian E2E/RLS, serta mencampur Teamspaces/Yjs dengan Billing.
2. Pengguna menginginkan sistem penghargaan profil bergaya GitHub (*Achievements*) & Reddit (*Trophies & Flairs*) yang memotivasi kontribusi pengetahuan berkualitas tanpa merusak prinsip anti-vanity `ADR-0027` dan `ADR-0032`.

### Keputusan yang Diambil
1. **Honest Epistemic Achievements, Community Trophies & Topic Flairs (`Fase 5G` · `v0.5.9`):**
   - Mengadaptasi medali bertingkat (4 tingkat: `Bronze → Silver → Gold → Evergreen`, pin maks 6 di `Public Profile`), *Audit Provenance* saat diklik (`AchievementProvenanceModal`), `Community Trophies` satu kali (*Founding Scholar*, *Verified Academic*), dan `Topic Flairs` berbasis karya/sitasi nyata (`user_profile_flairs`).
   - **Zero Dark Patterns:** Dilarang keras membuat *toxic daily streak*, *vanity engagement karma*, mutasi client-side ke `user_achievements`, atau membocorkan progres belajar privat (`learner_progress` / Scope C `spaced_repetition_state`, yang dibatasi eksklusif di `Private Study Milestones` Owner-Only).
   - **Server-Computed & Opt-In Privacy:** Seluruh pembukaan medali & flair dihitung SQL RPC `SECURITY DEFINER` `evaluate_user_achievements(p_user_id)` hanya dari catatan `public_listed` & aktor eksternal (`author_id <> actor_id`), dengan toggle opt-in `profiles.show_achievements_publicly`.
2. **Restrukturisasi Roadmap `v0.5.x → v1.0.0`:**
   - Menuntaskan kualitas platform lebih dulu di `Stage 2` (`5D`–`5I`: Settings & Setup `v0.5.6`, Folder Publishing `v0.5.7`, 100% i18n/Perf/E2E `v0.5.8`, Epistemic Achievements `v0.5.9`, Study Flow `v0.5.10–v0.5.11`).
   - Memisahkan **Organization Teamspaces & Yjs CRDT (`6A` · `v0.6.0`)** dan **External REST/MCP API (`6B` · `v0.7.0`)** serta **Hardening (`6D` · `v0.8.x`)** dari Billing.
   - Menempatkan **Local-First AI & Epistemic Coaches (`7A` · `v0.9.0`)** dan **Dynamic Plans, Quotas & Billing (`7B` · `v0.9.5`)** pada **tahap pengembangan paling akhir** tepat sebelum **Commercial GA (`7C` · `v1.0.0`)**.

### Konsekuensi & Verifikasi
- Mengurangi risiko hutang teknis sebelum komersialisasi dan menjaga kemurnian arsitektur lokal-pertama; dilacak di [`achievements-and-badges.md`](../../2-specs/achievements-and-badges.md), [`ai.md`](../../2-specs/ai.md), [`billing.md`](../../2-specs/billing.md), & [`roadmap.md`](../../1-product/roadmap.md).
