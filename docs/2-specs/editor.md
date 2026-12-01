---
title: CodeMirror 6 Editor, Isolated YAML & Mode-Aware Workbench
status: partial
updated: 2026-11-24
summary: Workbench Reading-First, CM6 Live/Source, Obsidian table, Aa Reading & Writing tergabung (5D), dan lazy-load vendor-cm6 (5F).
domain: editor
phases: ["0A", "2B", "3A", "5D", "5F"]
code:
  - src/domains/editor/EditorOrchestrator.tsx
  - src/domains/editor/components/DocumentWorkbench.tsx
  - src/domains/editor/components/DocumentWorkbenchHeader.tsx
  - src/domains/editor/components/EditorFoldableMarkdown.tsx
  - src/domains/editor/components/EditorInteractiveTable.tsx
  - src/domains/editor/components/EditorTableEditableCell.tsx
  - src/domains/editor/components/EditorTableColumnHeader.tsx
  - src/domains/editor/components/ReaderQuickPreferencesPopover.tsx
  - src/domains/editor/components/EditorMarkdownView.tsx
  - src/domains/editor/components/EditorModeContractBar.tsx
  - src/domains/editor/components/EditorPropertiesPanel.tsx
  - src/domains/editor/components/EditorHoverPreviewCard.tsx
  - src/domains/editor/components/EditorFormatToolbar.tsx
  - src/domains/settings/components/SettingsCommandPalette.tsx
  - src/domains/workspace/WorkspaceOrchestrator.tsx
  - src/domains/workspace/components/WorkspaceGroup.tsx
  - src/domains/workspace/components/WorkspaceSidebarPanel.tsx
tests:
  - src/domains/editor/__tests__/UiStep04To06Verification.test.tsx
  - src/domains/editor/__tests__/Wave3ACompactChromeI18nOmnibar.test.tsx
  - src/domains/editor/__tests__/FileEditorReadingFirstWorkbench.test.tsx
  - src/domains/editor/__tests__/EditorTablesFocusStabilityAndOptions.test.tsx
  - src/domains/workspace/__tests__/useWorkspaceStore.settings.test.ts
  - src/domains/workspace/__tests__/Wave3DeepExplorerAndStudio.test.tsx
decisions:
  - "0002"
  - "0006"
  - "0024"
  - "0028"
  - "0030"
  - "0033"
---

# CodeMirror 6 Editor & Mode-Aware Workbench

Workbench Reading-First terpadu (`DocumentWorkbench.tsx`) memadukan Reading Mode sebagai default untuk catatan berisi teks, Smart Default otomatis ke Edit Mode untuk catatan kosong, CM6 Live Preview/Source/Split, prose YAML terisolasi (`EditorPropertiesPanel.tsx`), sinkron token `--sidra-*`, Hover Preview, Omnibar `Ctrl/Cmd+K`, & adaptasi `Workspace Mode` ([ADR-0024](../3-architecture/decisions/0024-behavioral-workspace-mode-contracts-and-priority-order.md), [ADR-0030](../3-architecture/decisions/0030-interface-profiles-compact-chrome-and-omnibar.md)).

### Acceptance Criteria

1. `AC-1`: Penyuntingan via `EditorPropertiesPanel.tsx` menjaga prose Markdown tetap *lossless*.
2. `AC-2`: Token `--sidra-*` sinkron real-time dengan CM6 dan Reading View tanpa token legacy.
3. `AC-3`: Komponen Editor patuh `<= 300` LOC `.tsx` & menyediakan `/template` dari `.sidra/templates/*.md`.
4. `AC-4`: Panel samping & checklist Editor beradaptasi nyata ke `Freeform`, `Atlas`, `Studio`, dan `Study`.
5. `AC-5`: `EditorPropertiesPanel` & `EditorModeContractBar` mendukung mode 1-baris (*collapsed* di `Minimal`), serta *Hover Preview Card* untuk `[[wikilinks]]`/`[^footnotes]`.
6. `AC-6`: `Ctrl/Cmd+K` membuka Universal Omnibar (`Search`, `Quick Capture`, ganti Mode/`Interface Profile`/`EN↔ID`, `/template`, sitasi lintas-vault).
7. `AC-7`: **Smart Reading-First Default & Symmetric Layout** — catatan berisi teks terbuka di `reading` secara default dan catatan tanpa teks isi (termasuk YAML-only) terbuka di `live` (`resolveInitialDocumentMode`), dengan gutter simetris (`EditorFoldableMarkdown`) serta kontrol lebar `readable` (`76ch`) / `wide` di `DocumentWorkbench`.
8. `AC-8`: **Consistent Interactive Table & Obsidian Auto/Manual Sizing** — `InteractiveTable` digunakan seragam di Reading & Live Editing Mode (raw Markdown tabel hanya di Source Mode), tanpa cols slider tambahan; lebar kolom otomatis (`table-auto`) saat default dan beralih ke manual (`table-fixed`) saat garis kolom diseret (klik ganda / `Auto-fit columns` untuk reset), mendukung pembungkus kata utuh (`[overflow-wrap:break-word]`), sel edit klik-langsung dengan sintaks inline Markdown identik, sortir header, pencarian, ekspor CSV/Markdown, dan kartu mobile.
9. `AC-9`: **Multi-Device Ergonomics, Zero-Reload Focus & Synced Options** — pengalih mode `Read`/`Edit`/`Source`/`Split` (`Mod+Shift+E`), Quick Preferences `Aa` (*Spacing*, font, ukuran, lebar baca tersinkron ke token `--sidra-prose-*` di Reading & Edit), opsi perilaku editor CM6 (`tabIndents`, assist `properties`), Find-in-Note bar, `EditorFloatingSelectionToolbar`, `MobileReadingActionFab` & `MobileEditAccessoryBar`, plus stabilitas fokus tab/aplikasi tanpa *re-mount* atau *reload* vault saat berpindah jendela.
10. `AC-10`: **Quick Preferences Unified (`5D`) & Lazy CM6 (`5F`):** Tombol tunggal `Aa · Reading & Writing` menyatukan `ReaderQuickPreferencesPopover` + kontrol permukaan (`ADR-0033`), word count hanya di StatusBar, & `vendor-cm6` (`~585KB`) hanya dimuat saat tab edit dibuka.
11. `AC-11`: **Hardening (`v0.5.8`):** klik pertama `document-mode-edit` selalu aktif; auto-save terikat ke `node.id` keluar (tanpa cross-note overwrite); di `< 640px` saat IME, `TabBar`/`StatusBar` bawah disembunyikan agar `MobileEditAccessoryBar` utuh; input Command Palette ber-`pr-10`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** mencampur sintaks YAML `---` mentah ke kanvas tulis prose CM6 secara paksa.

### Code Anchors
- `src/domains/editor/components/{DocumentWorkbench,DocumentWorkbenchHeader,DocumentModeSwitcher,ReaderQuickPreferencesPopover,DocumentFindBar}.tsx` — Workbench Reading-First, switcher mode, Quick Prefs `Aa`, & Find bar.
- `src/domains/editor/components/{EditorInteractiveTable,EditorMarkdownView,EditorPropertiesPanel,EditorModeContractBar,EditorHoverPreviewCard}.tsx` — Tabel interaktif, CM6, YAML, contract bar, & hover preview.
- `src/domains/settings/components/SettingsCommandPalette.tsx` & `WorkspaceGroup.tsx` — Omnibar `Ctrl/Cmd+K` & split/tab strip.
