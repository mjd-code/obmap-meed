---
title: "ADR-0018: Single Adaptive SettingsHub Dual Navigator & Deep Explorer"
status: deprecated
superseded_by: ["0025", "0028", "0033"]
updated: 2026-11-24
summary: Menyatukan pengaturan ke SettingsHub adaptif (Dual Navigator) dan Deep Explorer 4 lensa; disupersede oleh ADR-0025 (Canvas + Explorer Views) & ADR-0028 (Essentials/Advanced).
---

# ADR-0018: Single Adaptive SettingsHub Dual Navigator & Deep Explorer

- **Status:** Superseded by ADR-0025 & ADR-0028
- **Tanggal:** 2026-11-20 (disupersede 2026-11-22)

### Ringkasan Keputusan Historis (Tombstone)
Menetapkan arsitektur `SettingsHub` adaptif (Breadcrumb + Synchronized Right Sidebar) tanpa inline nav rail. Konsep `Deep Explorer` dan istilah "lensa" dipensiunkan oleh [ADR-0025](0025-unified-canvas-and-explorer-views-architecture.md) (menjadi `Canvas` + `Explorer Views`), sementara struktur Settings diperluas ke `Essentials` vs `Advanced` oleh [ADR-0028](0028-progressive-ux-english-first-i18n-helphint-and-templates.md).
