---
title: Composable Workspace Chrome & Dynamic UI Registries
status: done
updated: 2026-11-24
summary: Arsitektur shell /editor berbasis 6 UI Registry, Zone Placement Contract 5 zona, WorkspaceLayoutPopover, & responsivitas 3-breakpoint WCAG 2.2 AA (0C, 1B, 5D).
domain: workspace
phases: ["0C", "1B", "5D"]
code:
  - src/domains/workspace/WorkspaceOrchestrator.tsx
  - src/domains/workspace/components/WorkspaceGlobalHeader.tsx
  - src/domains/workspace/components/WorkspaceHeaderProfileMenu.tsx
  - src/domains/workspace/components/WorkspaceLayoutPopover.tsx
  - src/domains/workspace/shared/hooks/useWorkspaceLayoutPopoverController.ts
  - src/domains/workspace/shared/hooks/useAuthorizedVaults.ts
  - src/domains/workspace/components/WorkspaceIconRibbon.tsx
  - src/domains/workspace/components/WorkspaceRibbon.tsx
  - src/domains/workspace/components/WorkspaceSidebarPanel.tsx
  - src/domains/workspace/components/WorkspaceRightSidebar.tsx
  - src/domains/workspace/components/WorkspaceGroup.tsx
  - src/domains/workspace/components/WorkspaceStatusBar.tsx
  - src/domains/workspace/components/WorkspaceViewRegistry.tsx
  - src/domains/workspace/shared/api/WorkspaceChromeRegistries.ts
  - src/domains/workspace/shared/api/ChromeLayoutService.ts
  - src/domains/workspace/components/ChromeSurfaceErrorBoundary.tsx
  - src/domains/workspace/components/WorkspaceDockPanels.tsx
  - src/domains/workspace/components/WorkspacePaneActionStrip.tsx
  - src/domains/workspace/components/WorkspaceSlidingPanes.tsx
  - src/domains/settings/components/SettingsWorkspaceChromePanel.tsx
tests:
  - src/domains/workspace/__tests__/WaveCComposableChrome.test.tsx
  - src/domains/workspace/__tests__/ChromeDeclutterAndOmnibar.test.tsx
decisions:
  - "0021"
  - "0022"
  - "0026"
  - "0033"
---

# Composable Workspace Chrome & Dynamic UI Registries

Shell `/editor` memakai **6 Dynamic UI Registries** (`ViewRegistry`, `SidebarDockRegistry`, `RibbonRegistry`, `TopBarRegistry`, `PaneChromeRegistry`, `StatusBarRegistry`). Preferensi `chrome.{desktop,mobile}` disimpan di Scope A (aman dari Fork, [ADR-0026](../3-architecture/decisions/0026-four-scope-config-separation-and-manifest-v4.md)); state tab aktif/split/dock di `.sidra/workspace-state.json` (Scope C).

### Acceptance Criteria

1. `AC-1`: Seluruh 6 zona chrome merender item dari registry dinamis tanpa daftar tombol hardcoded.
2. `AC-2`: `ribbonPosition` (`left|right|top|bottom|hidden`) & `showStatusBar` (`bottom|top|floating|hidden`) persisten pada desktop maupun mobile.
3. `AC-3`: Panel dock (default Left: `files`; default Right: `vcs`, `backlinks`, `outline`, `settings`) memakai header Obsidian 2-baris (Row 1: icon-only tab buttons + collapse; Row 2: judul panel + Pin & Move) dan dapat dipindah bebas antara Left ↔ Right Dock dengan urutan terjaga.
4. `AC-4`: Middlebar mendukung posisi `top|bottom|adaptive|hidden` dan gaya `classic|minimal|pills|stacked`.
5. `AC-5`: TopBar mendukung `full|compact|auto-hide|hidden` untuk Zen Mode.
6. `AC-6`: StatusBar memisahkan zona kiri/tengah/kanan berbasis `StatusBarRegistry` dengan toggle/reorder widget.
7. `AC-7`: Perubahan chrome mematuhi Headless Controller (`<= 300` LOC `.tsx`), pure Zustand actions, & token `--sidra-*`.
8. `AC-8`: **Zone Placement Contract & Declutter (`5D`, `ADR-0033`):** TopBar memiliki 1 tombol `Layout` (`WorkspaceLayoutPopover` menggantikan duplikasi 3 lokasi display menu), Right Sidebar tanpa Vault Footer ganda, Word Count tunggal di StatusBar, 3-breakpoint responsif (`<640`, `640–1023`, `>=1024`), & WCAG 2.2 AA focus trap.
9. `AC-9`: **Mobile Drawer (`v0.5.8`):** di `< 768px` Left & Right Sidebar berupa overlay `fixed` + backdrop sehingga pane editor tidak terdorong keluar viewport.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** membiarkan kontrol chrome memutasi `.sidra/config.json` v4 hanya karena pindah tab/dock, atau menaruh label usang `"Customize this surface"` / footer vault ganda.

### Code Anchors
- `src/domains/workspace/{WorkspaceOrchestrator,components/Workspace*,shared/api/WorkspaceChromeRegistries}.tsx` — Shell `/editor` & 6 UI Registries.
