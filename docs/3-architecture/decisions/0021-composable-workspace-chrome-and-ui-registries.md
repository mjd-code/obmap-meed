---
title: "ADR-0021: Composable Workspace Chrome & 6 Dynamic UI Registries"
status: done
updated: 2026-11-22
summary: Mengganti shell workspace statis dengan 6 UI Registry dinamis agar TopBar, Ribbon, Multi-Tab Docks, Middlebar, dan StatusBar dapat dibentuk ulang sepenuhnya.
---

# ADR-0021: Composable Workspace Chrome & 6 Dynamic UI Registries

- **Status:** Accepted / Implemented (`v0.0.12`; `chrome.{desktop,mobile}` dipindah ke User Preferences Scope A di Fase 1 per ADR-0026)
- **Tanggal:** 2026-11-21

### Konteks Masalah
Shell `/editor` masih bersifat statis: `showStatusBar` dan `ribbonPosition` belum terhubung ke komponen, panel sidebar kiri hanya menampung 3 tool tetap, TopBar dan TabStrip terkunci tata letaknya, serta belum ada titik ekstensi standar bagi plugin untuk menambah ikon ribbon, widget status bar, atau panel dock yang dapat dipindah.

### Keputusan yang Diambil
Mengganti layout chrome hardcoded dengan **6 Dynamic UI Registries** yang digerakkan oleh blok konfigurasi `appearance.chrome.desktop` dan `appearance.chrome.mobile`:
1. **`ViewRegistry`:** Registrasi dinamis tipe view leaf (menggantikan peta statis di `WorkspaceViewRegistry.tsx`).
2. **`SidebarDockRegistry`:** Sistem Left Dock dan Right Dock multi-tab (menggantikan sidebar statis) dengan kemampuan memindahkan panel antar Left ↔ Right Dock, pin/unpin, reorder, dan toggle visibilitas.
3. **`RibbonRegistry`:** Dukungan posisi `left | right | top | bottom | hidden`, drag-reorder item, toggle visibilitas per ikon, serta konfigurasi ukuran dan gaya ikon.
4. **`TopBarRegistry`:** Mode tampilan `full | compact | auto-hide | hidden` (Zen Mode) dengan slot kiri/tengah/kanan yang dapat diisi komponen inti maupun ekstensi.
5. **`PaneChromeRegistry`:** Kustomisasi Middlebar/Tab Strip dengan posisi `top | bottom | adaptive | hidden`, gaya tab `classic | minimal | pills | stacked` (*Sliding Panes*), serta slot Pane Action Bar kontekstual.
6. **`StatusBarRegistry`:** Posisi `bottom | top | floating | hidden` dan widget modular di zona kiri/tengah/kanan (word count, reading time, posisi kursor, preset aktif, status sinkronisasi, dan widget plugin).

### Konsekuensi & Verifikasi
- Pengguna dan pengembang memperoleh kebebasan tata letak setara Obsidian di desktop maupun mobile tanpa melanggar pola Headless Controller dan pure Zustand actions.
- Diverifikasi pada Fase 0C (`v0.0.12`) melalui uji state registry, persistensi layout di `.sidra/workspace-state.json` & `.sidra/config.json`, serta uji visual desktop/mobile.
