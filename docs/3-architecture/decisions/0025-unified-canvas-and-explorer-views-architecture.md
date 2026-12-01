---
title: "ADR-0025: Unified Canvas View & Explorer Views (Retiring Deep Explorer SVG)"
status: done
updated: 2026-11-22
summary: Melebur Graph, Mindmap, dan Deep Explorer menjadi satu Canvas2D interaktif plus Explorer Views (Table, Cards, Tree) serta menghapus SVG statis dan mutasi config semu.
---

# ADR-0025: Unified `Canvas` View & `Explorer Views`

- **Status:** Accepted & Implemented (Fase 2A · `v0.2.1`)
- **Tanggal:** 2026-11-22

### Konteks Masalah
Pada `v0.1.6`, Ribbon menampilkan tiga entri visualisasi yang tumpang-tindih (`Graph`, `Mindmap`, `Deep Explorer`). Panel `DeepExplorerLensViews.tsx` merender `<svg viewBox="0 0 520 220">` statis alih-alih mesin Canvas2D Sidra, klik tab di `useDeepExplorerController.ts` langsung memutasi `.sidra/config.json`, dan tombol `Physical Sync` hanya menambahkan tag `#reorg-*` di memori tanpa melakukan refactoring struktur folder/wikilink.

### Keputusan yang Diambil
1. **Satu Mesin `Canvas` View:** Menggabungkan *Graph* dan *Mindmap* ke satu `Canvas` View berbasis Canvas2D interaktif penuh (`graph-engine.md`) dengan *Layout Switcher* langsung di toolbar kanvas (`Free-Force` vs `Mindmap` | `Org` | `Timeline` | `Fishbone` | `Argument Map` | `Skill Tree`) serta filter *Group By*, *Branch*, *Depth*, dan *Orphans*.
2. **Satu `Explorer` View (`Table`, `Cards`, `Tree`):** Menyajikan proyeksi terstruktur berbasis properti YAML nyata, pencarian, pengelompokan dinamis, dan penyuntingan properti sebaris.
3. **Zero Theater & State Isolation:**
   - Menghapus seluruh placeholder SVG statis di `DeepExplorerLensViews.tsx` dan dead `activeLeaf.view.activeLens` di `WorkspaceStatusBar.tsx`.
   - Pergantian tampilan/layout tab aktif disimpan sebagai volatile state di `.sidra/workspace-state.json`; `.sidra/config.json` hanya berubah jika user menyimpan ulang *Vault Default* secara eksplisit.
   - Menghapus aksi `Physical Sync` palsu (`#reorg-*`); penataan ulang fisik hanya boleh hadir jika memindahkan berkas & menulis ulang `[[wikilinks]]` dengan Visual Diff preview.

### Konsekuensi & Verifikasi
- Mengakhiri kebingungan pemula antara Graph vs Mindmap vs Deep Explorer dan memusatkan seluruh inovasi spasial pada `graph/` Canvas2D.
- Diverifikasi pada Fase 2A (`v0.2.1`) lewat integration test `Canvas` unified switcher, zero static-SVG assertion, dan isolation test `.sidra/config.json`.
