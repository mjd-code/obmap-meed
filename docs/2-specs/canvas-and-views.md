---
title: Unified Canvas View & Explorer Views (Table, Cards, Tree)
status: done
updated: 2026-11-24
summary: Melebur Graph, Mindmap, dan Explorer ke 1 Canvas2D + Explorer Views, plus modernisasi vault_canvas_views 2-Column Live Preview parity dengan GraphFloatingDock (5D).
domain: graph
phases: ["2A", "5D"]
code:
  - src/domains/graph/GraphOrchestrator.tsx
  - src/domains/workspace/components/WorkspaceGraphLeaf.tsx
  - src/domains/workspace/components/DeepExplorerPanel.tsx
  - src/domains/workspace/components/DeepExplorerLensViews.tsx
  - src/domains/workspace/components/DeepExplorerTableAndCardsViews.tsx
  - src/domains/workspace/components/WorkspaceDeepExplorerLeaf.tsx
  - src/domains/workspace/shared/hooks/useDeepExplorerController.ts
  - src/domains/workspace/shared/utils/deepExplorerTypes.ts
  - src/domains/workspace/shared/utils/physicalRefactorEngine.ts
  - src/domains/settings/components/SettingsDeepExplorerConfigSection.tsx
tests:
  - src/domains/graph/__tests__/compositeLayoutEngine.test.ts
  - src/domains/workspace/__tests__/Wave3DeepExplorerAndStudio.test.tsx
  - src/domains/settings/__tests__/WorkspaceSetupAndVaultPortfolio.test.tsx
decisions:
  - "0003"
  - "0023"
  - "0025"
  - "0033"
---

# Unified `Canvas` View & `Explorer Views` (`Table` · `Cards` · `Tree`)

Menyatukan visualisasi ke 2 `Workspace Views` ([ADR-0025](../3-architecture/decisions/0025-unified-canvas-and-explorer-views-architecture.md)): **`Canvas` View** (1 Canvas2D engine: `Free-Force` + 6 solver deterministik + filter) dan **`Explorer Views`** (`Table`, `Cards`, `Tree` berbasis `.md`+YAML, grouping dinamis, & *Physical Refactoring* via `physicalRefactorEngine.ts` dengan *Visual Diff Preview*).

### Acceptance Criteria

1. `AC-1`: Ribbon & `ViewRegistry` hanya mengekspos **`Canvas`** dan **`Explorer`** — nol duplikasi entri `Graph` vs `Mindmap` vs `Deep Explorer`.
2. `AC-2`: Tidak ada render `<svg>` statis pengganti kanvas interaktif di `Canvas` maupun `Explorer Views`.
3. `AC-3`: Pergantian layout/view tab disimpan di `.sidra/workspace-state.json` (Scope C) tanpa mendirty `.sidra/config.json` kecuali user menyimpan *Vault Default*.
4. `AC-4`: `Virtual Grouping` menjamin nol mutasi `.md`; *Physical Refactoring* memindahkan file, memperbarui `[[wikilinks]]`, & menampilkan *Visual Diff Preview*.
5. `AC-5`: **Modernisasi `vault_canvas_views` (`5D`, `ADR-0033`):** 2-Column Live Sticky Mini-Canvas2D Preview, paritas penuh dengan `GraphFloatingDock` (Skeleton Presets, Branch Palette, Atmosphere, Physics, Graph Templates), & stepper `default_depth` / input `branch_filter` interaktif.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menyebut tampilan ini `"Lens"` di UI baru atau membuat `Physical Sync` palsu `#reorg-*`.

### Code Anchors
- `src/domains/graph/GraphOrchestrator.tsx` & `WorkspaceGraphLeaf.tsx` — Mesin Canvas2D tunggal.
- `src/domains/workspace/components/{DeepExplorerPanel,DeepExplorerLensViews,DeepExplorerTableAndCardsViews}.tsx` — Panel `Explorer Views`.
- `src/domains/workspace/shared/{hooks/useDeepExplorerController,utils/deepExplorerTypes,utils/physicalRefactorEngine}.ts` & `SettingsDeepExplorerConfigSection.tsx` — Controller Scope C, refactor engine, & default Manifest.
