---
title: Deterministic Graph & Visual Engine (Canvas2D Core)
status: done
updated: 2026-11-22
summary: Mesin Canvas2D tunggal di balik Canvas View yang memisahkan Free-Force D3 vs solver deterministik komposit, Hierarchical Store Bridge, dan .sidra/mindmap-layout.json.
domain: graph
phases: ["0A", "0D", "2A"]
code:
  - src/domains/graph/GraphOrchestrator.tsx
  - src/domains/graph/shared/hooks/useGraphCanvasController.ts
  - src/domains/graph/shared/utils/layoutCategory.ts
  - src/domains/graph/shared/utils/compositeLayoutEngine.ts
  - src/domains/graph/shared/utils/cascadingStyleResolver.ts
  - src/domains/graph/shared/utils/mindmapLayoutManifest.ts
  - src/domains/graph/shared/utils/relationshipRouter.ts
tests:
  - src/domains/graph/__tests__/relationshipRouterPerformance.test.ts
  - src/domains/graph/__tests__/compositeLayoutEngine.test.ts
  - src/domains/graph/__tests__/cascadingStyleResolver.test.ts
  - src/domains/graph/__tests__/markdownOutlineMindmapBridge.test.ts
  - src/domains/graph/__tests__/leafStoreBridge.test.ts
  - src/domains/metadata/__tests__/MetadataCacheAndParsers.test.ts
decisions:
  - "0003"
  - "0006"
  - "0025"
---

# Deterministic Graph & Visual Engine

Mesin graf Canvas2D Sidra menjadi satu-satunya mesin visualisasi spasial di balik **`Canvas` View** ([ADR-0025](../3-architecture/decisions/0025-unified-canvas-and-explorer-views-architecture.md)), memisahkan simulasi fisika berkelanjutan (`Free-Force`) dari *solver deterministik* berkoordinat tetap bebas tabrakan (`Mindmap`, `Org`, `Timeline`, `Fishbone`, `Argument Map`, `Skill Tree`).

### Arsitektur Teknis
1. **Deterministic Solvers (`layoutCategory.ts`, `compositeLayoutEngine.ts`):** Mengunci `fx`/`fy` dan menjalankan *Two-Pass Composite Layout* dengan deteksi AABB overlap serta *subtree mode overrides*, *Boundary*, dan *Summary* (`boundarySummarySolver.ts`).
2. **4-Level Cascading Style & WCAG AA Guard (`cascadingStyleResolver.ts`):** Level 1 Skeleton (`sidra-midnight`, `daylight-paper`, dll.) → Level 2 Role → Level 3 Smart Branch HSL → Level 4 Local Override dengan kontras minimum `4.5:1`.
3. **Dual Update Pipeline & Frame Invalidation:** Perubahan visual (`buildPaintSignature`) tidak memicu ulang layout solver (`buildLayoutSignature`), namun wajib memicu `graphRef.current?.refresh?.()` pada kanvas statis.
4. **Hierarchical Store Bridge & Sidecar Manifest:** `LeafGraphConfigStore` dan `LeafGraphInteractionStore` menulis tembus ke store global; koordinat manual, boundary, & summary disimpan di `.sidra/mindmap-layout.json` (Scope C).

### Acceptance Criteria

1. `AC-1`: Zero AABB overlap di 100 pohon campuran pada `compositeLayoutEngine.test.ts`.
2. `AC-2`: Semua *Skeleton Presets* menjamin kontras teks `>= 4.5:1`.
3. `AC-3`: Mutasi visual pada `cooldownTicks === 0` langsung me-refresh frame Canvas2D.
4. `AC-4`: Manifest layout tersimpan di `.sidra/mindmap-layout.json` tanpa mengotori isi berkas `.md`.
5. `AC-5`: **Dense Canvas Guard (`v0.5.8`):** `relationshipRouter.ts` memakai spatial grid + cache posisi; di atas `150` node / `250` edge beralih ke kurva ringan (lencana `canvas-dense-routing-indicator`), `Free-Force` dibatasi lalu berhenti saat konvergen, dan tab kanvas tersembunyi di-pause.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** mencampur simulasi fisika D3 kontinu ke layout deterministik (`layoutCategory.ts`).

### Code Anchors

- `src/domains/graph/shared/utils/compositeLayoutEngine.ts` — Engine komposit dua lintasan deterministik.
- `src/domains/graph/shared/utils/cascadingStyleResolver.ts` — Pewarisan warna 4 tingkat & dual signature.
- `src/domains/graph/shared/utils/mindmapLayoutManifest.ts` — Persistensi sidecar `.sidra/mindmap-layout.json`.
- `src/domains/graph/shared/hooks/useGraphCanvasController.ts` — Controller Canvas2D & invalidasi frame.
