---
title: "ADR-0027: Honest Profile, Explore & Study LMS Entity Ontology"
status: partial
updated: 2026-11-22
summary: Memisahkan tegas Vault, Published Work, Courses Taught, My Learning, dan Citations (Cited By vs References) serta menghapus metrik/SVG palsu dari Profile & Explore.
---

# ADR-0027: Honest Profile, Explore & Study LMS Entity Ontology

- **Status:** Accepted / Implementation Scheduled (Fase 1C `v0.1.10` & Fase 4 `v0.5.0`)
- **Tanggal:** 2026-11-22

### Konteks Masalah
Pada `v0.1.6`, `CommunityDiscoveryService.ts` dan `ScholarProfileView.tsx` mencampuradukkan konsep inti: Tab `Karya` dan `Vaults` menampilkan daftar `user_vaults` yang sama; `scholar.orcid` diisi `"CC BY-SA 4.0"`; `stats.followers` diisi `"N Vault"`; `sparksCount`/`forksCount` hardcoded `0`; `LMS Mastery` dihitung dari frontmatter kursus milik author sendiri; Tab 4 `Views` merender SVG statis palsu (`CommunitySvgThumbnail`); `resolveTopic()` jatuh ke `"Rekayasa Perangkat Lunak"`.

### Keputusan yang Diambil
1. **Lima Entitas Berbeda:**
   - **Vault:** Wadah/repositori berkas (lokal/cloud/shared/public).
   - **Published Work (`Works`):** Karya terbitan dengan `Public Format` (`atlas|publication|course|template`), boleh berasal dari Vault maupun Note/Folder spesifik (walau Vault induknya `private`).
   - **Courses Taught:** Subset `Published Work` berformat `course` yang dibuat `@username`.
   - **My Learning:** Kursus yang diikuti user sebagai Learner (`course_enrollments` & `learner_progress`), private-by-default.
   - **Citations:** Dipisah tegas menjadi **Incoming Citations (`Cited By`)** vs **Outgoing References** (bukan menghitung wikilink internal).
2. **Penataan Tab Profile (`/@:username`) & Eksekusi Bertahap:**
   - Visitor: 3 tab bersih (`Works`, `Vaults`, `Network`). Owner: +Creator Cockpit Strip, full `Vaults`, dan `My Learning` (menghapus Tab 4 `Views` SVG palsu).
   - **Fase 1C (`v0.1.10` — Honest UI Purge):** Menghapus seluruh string/angka/SVG palsu agar UI jujur 100%.
   - **Fase 4 (`v0.4.1`–`v0.5.0`):** Menambah migrasi SQL nyata (`published_works`, `cross_vault_citations`, `course_enrollments`, `learner_progress`, `user_follows`, `work_sparks`, `vault_forks`, serta kolom profil `affiliation`, `orcid_id`, `headline`) + RLS.

### Konsekuensi & Verifikasi
- Mengakhiri distorsi peran Pengajar vs Pelajar dan duplikasi `Karya`/`Vaults`.
- Diverifikasi di Fase 1C (zero fake metrics) dan Fase 4 (integrasi SQL + RLS + test end-to-end).
