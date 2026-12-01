---
title: "ADR-0008: Domain dashboard (/profile & /@:username) & Derived Knowledge Views"
status: done
updated: 2026-11-22
summary: Mengimplementasikan domain dashboard terintegrasi ke Unified Profile Hub (/@:username & /profile) dengan Instagram Creator Model, Core Presets < 90s, dan Derived Views murni dari .md + YAML.
---

# ADR-0008: Domain `dashboard` (`/profile` & `/@:username`) & Derived Knowledge Views

- **Status:** Done
- **Tanggal:** 2026-11-22

### Konteks Masalah
Sebelumnya rute manajemen vault dan editor terpecah tanpa hub kreator yang menyatu dengan identitas cendekiawan, sementara TopBar global harus tetap ringkas (`Explore | Profile | Editor`).

### Keputusan yang Diambil
1. Melakukan **hard cutover** semantic routing: workbench CM6/Graph berpindah ke `/editor`, sedangkan manajemen portofolio vault pindah ke domain **`src/domains/dashboard/`** di `/profile` yang beresolusi otomatis ke Unified Profile Hub **`/@:username`** (Instagram Creator Model: 4 Zones + 4 Tabs).
2. Zona 2 (`ProfileCreatorDashboardStrip`), kontrol portofolio multi-vault (`DashboardVaultPortfolioPanel`), dan Tab 4 *Derived Views* (`Cards`, `Table`, `Tree`, `Diagram`, `Graph`) terisolasi khusus Owner serta berakar murni dari `.md` + YAML Frontmatter + `.sidra/config.json`.

### Konsekuensi & Verifikasi
Pengguna memperoleh satu pusat portofolio & analitik vault tanpa menambah pill di TopBar. Diverifikasi oleh `UnifiedProfileDashboardHub.test.tsx`, `npm run verify`, dan audit browser desktop/mobile.
