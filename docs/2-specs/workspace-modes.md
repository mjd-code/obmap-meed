---
title: Workspace Modes & Behavioral Contracts (Freeform -> Atlas -> Studio -> Study)
status: done
updated: 2026-11-23
summary: Kontrak perilaku nyata 4 Workspace Modes (Freeform -> Atlas -> Studio -> Study), impact preview, serta pemisahan Vault Storage Selector dari Mode.
domain: workspace
phases: ["2C"]
code:
  - src/domains/workspace/shared/utils/workspaceModeContracts.ts
  - src/domains/workspace/WorkspaceOrchestrator.tsx
  - src/domains/editor/components/EditorModeContractBar.tsx
  - src/domains/editor/components/EditorMarkdownView.tsx
  - src/domains/settings/shared/utils/presetCatalog.ts
  - src/domains/settings/shared/stores/useSidraConfigStore.ts
  - src/domains/settings/components/SettingsWorkspacePresetSection.tsx
  - src/domains/settings/components/SettingsPresetMiniHelpCard.tsx
  - src/domains/settings/components/SettingsIdealReferencePackCard.tsx
  - src/domains/workspace/components/WorkspaceStatusBar.tsx
tests:
  - src/domains/vault/__tests__/VaultManager.test.ts
  - src/domains/settings/__tests__/Wave1ConfigAndShell.test.tsx
  - src/domains/settings/__tests__/LiveEnginesAndIdealVaultsV011.test.tsx
  - src/domains/workspace/__tests__/Stage02V010MainAppConsolidation.test.tsx
  - src/domains/workspace/__tests__/Wave3DeepExplorerAndStudio.test.tsx
decisions:
  - "0017"
  - "0023"
  - "0024"
  - "0032"
---

# Workspace Modes & Behavioral Contracts

`Workspace Mode` (`mode.primary_mode` di `.sidra/config.json` v4) adalah **kontrak perilaku Vault** atas `.md` unopinionated ([ADR-0024](../3-architecture/decisions/0024-behavioral-workspace-mode-contracts-and-priority-order.md)): **`Freeform → Atlas → Studio → Study`**.

| Mode | Permukaan & Canvas/Explorer Default | Kontrak YAML & Conditioning | Output |
| :--- | :--- | :--- | :--- |
| **`Freeform`** *(#1)* | Document + quick `Canvas` (`free-force` · `cards`) | **Nol wajib** (`suppressYamlWarnings`); 0 gate | Bebas |
| **`Atlas`** *(#2)* | **Canvas-first** + Inspector (`mindmap`/`argument-map` · `cards`/`table`) | Soft (`claim_type`, `epistemic_status`, `sources`, + `source_tier` Fase 5 di [learning-tools.md](learning-tools.md)); *orphan hints* non-blocking | **`atlas`** |
| **`Studio`** *(#3)* | Focus Editor + Chapters + Live Preview (`timeline` · `table`) | Editorial (`editorial_status`, `slug`, `summary`, `license`); checklist | **`publication`** |
| **`Study`** *(#4)* | **Author** vs **Learner** (`org-chart` + `skill-tree` · `tree`) | Curriculum (`study_level`, `prerequisites`, `checkpoint`); gate Learner-only | **`course`** |

### Acceptance Criteria

1. `AC-1`: Mengganti `Workspace Mode` mengubah permukaan default, dock panel, petunjuk YAML, conditioning, & default `Public Format` di `/editor` tanpa merusak `.md`.
2. `AC-2`: Mengubah mode/starter di Settings wajib menampilkan **Mini Help** & **Impact Preview** Scope B sebelum commit ke `.sidra/config.json`.
3. `AC-3`: Pergantian Mode Vault **tidak pernah** menimpa tema, font, hotkeys, atau layout chrome pribadi user (`UserPreferencesStore` Scope A).
4. `AC-4`: Tidak ada *dead toggle* di StatusBar maupun penamaan keliru pada pemilih storage vault.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** memaksa ganti tema Light/Dark saat memilih Mode, memunculkan gate/warning YAML di `Freeform`, atau membocorkan guardrail belajar (`Active Slots`, `I/O Nudge`, [ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)) ke `Freeform`, `Atlas`, maupun `Studio`.

### Code Anchors
- `src/domains/workspace/shared/utils/workspaceModeContracts.ts` & `EditorModeContractBar.tsx` — Kontrak 4 mode & bar Editor.
- `src/domains/settings/shared/{utils/presetCatalog,stores/useSidraConfigStore}.ts` & `SettingsWorkspacePresetSection.tsx` — Preset, diff Scope B, & commit Zod.
- `src/domains/workspace/components/WorkspaceStatusBar.tsx` — StatusBar bebas dead toggle.
