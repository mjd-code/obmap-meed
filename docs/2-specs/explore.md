---
title: Explore Directory, Public Formats & Safe Forking (/explore)
status: partial
updated: 2026-11-24
summary: Direktori /explore berbasis Public Format, Topic Hub, Typed Citations, Sparks, Hierarchical PublicReader (5E), Topic Flair pills (5G), & Scoped Fork preserving tree (4D, 5E).
domain: community
phases: ["0B", "1C", "4A", "4B", "4C", "4D", "5E", "5G"]
depends_on: ["docs/2-specs/profile.md", "docs/2-specs/share-access-versions.md"]
code:
  - src/domains/community/CommunityOrchestrator.tsx
  - src/pages/PublicReader.tsx
  - src/domains/community/components/ExploreDirectoryView.tsx
  - src/domains/community/components/ExploreArtifactCard.tsx
  - src/domains/community/components/ExploreQuickPeekDrawer.tsx
  - src/domains/community/components/ExploreScopedForkControls.tsx
  - src/domains/community/components/ExploreTopicHubPanel.tsx
  - src/domains/community/components/CiteWorkPopover.tsx
  - src/domains/community/components/ContextualSparksPanel.tsx
  - src/domains/community/components/QuickPeekProofOfWorkSection.tsx
  - src/domains/community/shared/hooks/useExploreDirectoryController.ts
  - src/domains/community/shared/api/CommunityDiscoveryService.ts
  - src/domains/community/shared/api/SocialWorksService.ts
  - src/domains/community/shared/utils/communityCatalogData.ts
  - src/domains/community/shared/utils/topicHubUtils.ts
  - src/domains/community/shared/utils/citationFormatter.ts
  - src/domains/community/shared/utils/contextualSparksUtils.ts
  - src/domains/community/shared/utils/proofOfWorkUtils.ts
  - src/domains/community/shared/stores/useCommunityStore.ts
  - src/domains/vcs/shared/utils/upstreamSyncEngine.ts
tests:
  - src/domains/community/__tests__/CommunityRouting.test.ts
  - src/domains/community/__tests__/Wave4ExploreAndScholarProfile.test.tsx
  - src/domains/community/__tests__/Fase4ASocialWorksService.test.ts
  - src/domains/community/__tests__/Fase4BDiscoveryTopicHubCiteAndReader.test.tsx
  - src/domains/community/__tests__/Fase4CSparksLineageAndConstellation.test.tsx
  - src/domains/vcs/__tests__/Fase4DScopedForkAndUpstreamSync.test.tsx
decisions:
  - "0007"
  - "0010"
  - "0023"
  - "0027"
  - "0031"
  - "0032"
  - "0033"
  - "0034"
---

# Explore Directory (`/explore`) & Safe Forking

`/explore` mengindeks karya `public_listed` berdasarkan **`Public Format`** (`atlas|publication|course|template`), *Topic Hub*, *Contextual Sparks*, & *Scoped Fork* aman ([ADR-0023](../3-architecture/decisions/0023-five-layer-orthogonal-taxonomy-and-lens-retirement.md), [ADR-0027](../3-architecture/decisions/0027-honest-profile-explore-and-study-lms-entity-ontology.md), [ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)). Celah Fase 4 (`v0.4.3`–`v0.5.0`): wiring DB `published_works` (`?v=N`), `work_sparks` (`spark_intent`), `vault_forks` (`fork_mode`), Topic Hub, & 1-Click Cite.

### Acceptance Criteria

1. `AC-1`: Rute `/explore` terproteksi `RESERVED_SLUGS` dan hanya mengindeks karya bervisibilitas `public_listed`.
2. `AC-2`: Filter memakai istilah baku **`Public Format`** (`all | atlas | publication | course | template`), tanpa `"Lens"`.
3. `AC-3`: **Scoped Fork** (`fork_mode`: `full | selective | remix`) selalu membuat **Vault baru** bersih (`.sidra/config.json` v4 + `vault_forks`) dan **nol mutasi** `UserPreferencesStore` (Scope A) maupun vault aktif sebelumnya.
4. `AC-4`: Kartu & Quick Peek hanya menampilkan metrik nyata (topik eksplisit, sitasi bertipe, jumlah node, & **Contextual Sparks** `spark_intent` ber-`UNIQUE` anti-spam — nol placeholder).
5. `AC-5`: **Topic Hub** (`topic:<slug>`) menggabungkan klaim `supports`/`refutes`/`extends` lintas-vault plus **1-Click Cite This Work** (Sidra/APA/MLA/Chicago/BibTeX).
6. `AC-6`: **Hierarchical `PublicReader` & Topic Flair Pills (`5E`, `5G`):** `/:username/:vaultSlug` membuka Vault Root Overview (pohon folder/file + Folder Overview ber-`<PublicReaderAsideRail />`), `forkArtifactWithPreset` mempertahankan `parentId`/`depth`, & kartu author menampilkan *Topic Flair* aktif bila diizinkan (`5G`).

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menimpa preferensi pribadi saat Fork, memakai label `"Lens"` untuk `spark_intent`, atau menampilkan angka *Sparks* / durasi kursus palsu.

### Code Anchors
- `src/domains/community/components/{ExploreDirectoryView,ExploreArtifactCard,ExploreQuickPeekDrawer}.tsx` — Direktori, kartu, & Quick Peek.
- `src/domains/community/shared/{utils/communityCatalogData.ts,api/CommunityDiscoveryService.ts}` — Filter `public_listed`, `forkArtifactWithPreset()`, & query DB Fase 4.
