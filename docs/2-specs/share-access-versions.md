---
title: Share, Access & Essential VCS (Vault, Folder & Note Sovereignty)
status: done
updated: 2026-11-24
summary: Notion-style 2-tab Share Popover & compact ShareModal (Share · Publish), Page History & Visual Diff (This Note · Vault & Proposals), Hierarchical Folder Publishing SQL, & Privacy Safety Gate (4D, 5E).
domain: collaboration
phases: ["0B", "1D", "4A", "4D", "5E"]
depends_on: ["docs/2-specs/sidra-config.md"]
code:
  - src/domains/collaboration/CollaborationOrchestrator.tsx
  - src/domains/collaboration/components/SharePopover.tsx
  - src/domains/collaboration/components/ShareModal.tsx
  - src/domains/collaboration/components/SharePopoverContent.tsx
  - src/domains/collaboration/components/SharePopoverShareTab.tsx
  - src/domains/collaboration/components/SharePopoverPublishTab.tsx
  - src/domains/collaboration/components/ShareDrawerUpstreamSyncCard.tsx
  - src/domains/collaboration/components/PublishSafetyGateModal.tsx
  - src/domains/collaboration/components/PublicPreviewModal.tsx
  - src/domains/collaboration/components/CollabDiffViewer.tsx
  - src/domains/collaboration/shared/api/VaultPublishService.ts
  - src/domains/collaboration/shared/hooks/useShareAccessVersionsController.ts
  - src/domains/collaboration/shared/hooks/useUpstreamSyncController.ts
  - src/domains/collaboration/shared/utils/shareRoleLabels.ts
  - src/domains/community/components/PublicVaultRootOverview.tsx
  - src/domains/community/shared/api/SocialWorksService.ts
  - src/domains/community/components/CiteWorkPopover.tsx
  - src/domains/workspace/components/WorkspaceSidebarQuickActions.tsx
  - src/domains/vcs/VcsOrchestrator.tsx
  - src/domains/vcs/components/VcsCreateMergeRequestModal.tsx
  - src/domains/vcs/components/VcsSidebarPanel.tsx
  - src/domains/vcs/components/VcsVaultHistoryView.tsx
  - src/domains/vcs/components/NoteHistoryTimelinePanel.tsx
  - src/domains/vcs/components/NoteHistoryDiffPreview.tsx
  - src/domains/vcs/components/VcsProposalDiffDialog.tsx
  - src/domains/vcs/shared/hooks/useNoteHistoryController.ts
  - src/domains/vcs/shared/utils/notionDiffEngine.ts
  - src/domains/vcs/shared/utils/vcsDiffEngine.ts
  - src/domains/vcs/shared/utils/vcsLiveDiff.ts
  - src/domains/vcs/shared/utils/upstreamSyncEngine.ts
  - src/domains/settings/components/SettingsPublishNoteMatrix.tsx
  - src/domains/settings/components/PublishTreeMatrixRow.tsx
  - src/domains/settings/components/SettingsShareLinksCard.tsx
  - src/domains/settings/components/SettingsSiteCustomizationCard.tsx
  - src/domains/settings/components/SettingsVcsHistoryPanel.tsx
  - src/domains/settings/shared/stores/useWorkspaceVcsStudioStore.ts
tests:
  - src/domains/auth/__tests__/ReleaseStageAndPolicyEngine.test.ts
  - src/domains/auth/__tests__/Fase4ASqlAndPolicySymmetry.test.ts
  - src/domains/workspace/__tests__/Wave3DeepExplorerAndStudio.test.tsx
  - src/domains/workspace/__tests__/Stage02V010MainAppConsolidation.test.tsx
  - src/domains/collaboration/__tests__/CollaborationUrlAndBulkPublish.test.ts
  - src/domains/collaboration/__tests__/HierarchicalPublishing.test.ts
  - src/domains/collaboration/__tests__/ShareVersionsAndTreeMatrix.test.tsx
  - src/domains/community/__tests__/Fase4BDiscoveryTopicHubCiteAndReader.test.tsx
  - src/domains/community/__tests__/Fase4CSparksLineageAndConstellation.test.tsx
  - src/domains/community/__tests__/PublicReaderHierarchyAndPreview.test.tsx
  - src/domains/vcs/__tests__/VcsDiffHashAndStore.test.ts
  - src/domains/vcs/__tests__/Fase4DScopedForkAndUpstreamSync.test.tsx
  - src/domains/vcs/__tests__/NotionHistoryAndDiffEngine.test.tsx
decisions:
  - "0005"
  - "0010"
  - "0023"
  - "0027"
  - "0029"
  - "0032"
  - "0033"
---

# Share, Publish & Page History

**Share Popover** (`SharePopover.tsx`) & **Share Modal** (`ShareModal.tsx`) menyediakan 2 tab ringkas (**Share** & **Publish**). Riwayat versi ada di **Right Sidebar → Version History** (`VcsSidebarPanel.tsx`: `This Note` + `Vault & Proposals`) dengan *Author/AI Attribution*, *Row-Level Table & Prose Visual Diff* (`NoteHistoryDiffPreview.tsx`), *Scoped Fork*, & *Upstream Sync* ([ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)).

### Acceptance Criteria

1. `AC-1`: Kebijakan akses & publikasi simetris antara `policyEngine.ts` dan `public.can_access_resource(...)` di RLS.
2. `AC-2`: Dokumen `private`/`shared` terbatas pada prinsipal terotorisasi; `public_unlisted` tidak masuk `/explore`.
3. `AC-3`: `vcsDiffEngine.ts` & `notionDiffEngine.ts` mendeteksi selisih Markdown, YAML, & baris tabel secara deterministik.
4. `AC-4`: **Scoped Fork & Upstream Sync (`ADR-0032`):** Jaga `parentId`/`depth`, *diff preview*, *selective apply*, *restore point*, *Detach*, nol overwrite lokal/Scope A.
5. `AC-5`: **Share Popover & Page History (`5E`, `ADR-0033`):** `SharePopover` 2 tab (nol `<Sheet>`), `•••` → `Version history` ke Right Sidebar, `NoteHistoryDiffPreview` (`Visual | Raw Diff` + *Backup before restore*), & SettingsHub `vault_sharing` (`Share & Access` + `Publish & Site`).

### Anti-Patterns
- **DILARANG** memakai `<Sheet>` Share drawer, label `Presentation Lens`, atau upstream sync destruktif.

### Code Anchors
- `src/domains/collaboration/components/{SharePopover,ShareModal,SharePopoverContent,PublishSafetyGateModal,PublicPreviewModal,CollabDiffViewer}.tsx`, `VaultPublishService.ts`
- `src/domains/vcs/{components/VcsSidebarPanel,components/NoteHistoryDiffPreview,shared/utils/notionDiffEngine}.tsx`
- `src/domains/settings/components/{SettingsVaultPublishSection,SettingsPublishNoteMatrix,SettingsVcsHistoryPanel}.tsx`
