---
title: Canonical Scholar Profile & Honest Unified Hub (/@:username & /profile)
status: partial
updated: 2026-11-24
summary: Rute /:username & /@:username (Works, Vaults, Network Constellation/Citations, Private My Learning), batas Public Profile vs Personal Profile Settings (5F), & Pinned Achievements/Flairs (5G).
domain: community
phases: ["0B", "1C", "4A", "4B", "4C", "5F", "5G"]
depends_on: ["docs/2-specs/share-access-versions.md", "docs/2-specs/study-mode.md"]
code:
  - src/domains/community/CommunityOrchestrator.tsx
  - src/domains/community/shared/api/PublicReaderService.ts
  - src/domains/community/shared/api/CommunityDiscoveryService.ts
  - src/domains/community/shared/api/SocialWorksService.ts
  - src/domains/community/shared/utils/reservedSlugs.ts
  - src/domains/community/shared/hooks/useScholarProfileController.ts
  - src/domains/community/components/ScholarProfileView.tsx
  - src/domains/community/components/ScholarIdentityHeader.tsx
  - src/domains/community/components/ProfileHighlightsRail.tsx
  - src/domains/community/components/ScholarKnowledgeJourneyPanel.tsx
  - src/domains/community/components/ScholarConstellationAndCitations.tsx
  - src/domains/community/components/ScholarVaultCollectionsPanel.tsx
  - src/domains/community/components/OwnerMyLearningPanel.tsx
  - src/domains/community/components/CiteWorkPopover.tsx
  - src/domains/community/components/ContextualSparksPanel.tsx
  - src/domains/community/components/PublicReaderAsideRail.tsx
  - src/domains/community/components/ScholarWorkCard.tsx
  - src/domains/community/components/ScholarConstellationLegendBar.tsx
  - src/domains/community/components/QuickPeekProofOfWorkSection.tsx
  - src/domains/community/shared/hooks/usePublicReaderController.ts
  - src/domains/community/shared/utils/citationFormatter.ts
  - src/domains/community/shared/utils/markdownTocExtractor.ts
  - src/domains/community/shared/utils/contextualSparksUtils.ts
  - src/domains/community/shared/utils/proofOfWorkUtils.ts
  - src/domains/community/shared/utils/skillConstellationEngine.ts
  - src/pages/PublicReader.tsx
  - src/domains/settings/components/SettingsAccountAcademicFields.tsx
  - src/domains/collaboration/shared/utils/publicUrlHelper.ts
tests:
  - src/domains/community/__tests__/CommunityRouting.test.ts
  - src/domains/community/__tests__/Wave4ExploreAndScholarProfile.test.tsx
  - src/domains/community/__tests__/Fase4ASocialWorksService.test.ts
  - src/domains/community/__tests__/Fase4BDiscoveryTopicHubCiteAndReader.test.tsx
  - src/domains/community/__tests__/Fase4CSparksLineageAndConstellation.test.tsx
  - src/domains/auth/__tests__/Fase4ASqlAndPolicySymmetry.test.ts
  - src/domains/dashboard/__tests__/UnifiedProfileDashboardHub.test.tsx
decisions:
  - "0007"
  - "0008"
  - "0010"
  - "0027"
  - "0031"
  - "0032"
  - "0034"
---

# Canonical Scholar Profile (`/@:username` & `/:username`)

Rute kanonik **`/@:username`** & **`/:username`** memisahkan **Vault**, **Published Work (`Works`)**, **Courses Taught**, **My Learning** (Owner-only), & **Citations** ([ADR-0027](../3-architecture/decisions/0027-honest-profile-explore-and-study-lms-entity-ontology.md), [ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md)):
- **Visitor:** `Works` (+ *Proof-of-Work Lineage* & *Struggle Log*), `Vaults`, `Network` (*Skill Constellation* + *Cited By* & *References*).
- **Owner:** + Creator Cockpit, full `Vaults`, & **`My Learning`** (private-by-default).

### Acceptance Criteria

1. `AC-1`: `publicUrlHelper.ts` menghasilkan URL `/:username/:vaultSlug/:noteSlug` (`?v=N`), dan `RESERVED_SLUGS` menolak handle sistem di klien & SQL.
2. `AC-2`: **Zero Theater Rule:** Nol string hardcoded palsu, SVG statis palsu, atau author-frontmatter sebagai `LMS Mastery`.
3. `AC-3`: Tab **`Works`** menampilkan `Published Work` berversi (`version_number`, `content_sha256`), **Proof-of-Work Lineage** (`curriculum_source_work_id`), & bagian opsional **Struggle Log**.
4. `AC-4`: **`My Learning`** Owner-only memakai **Evidence-Gated Mastery** di `learner_progress`: `applied` wajib `artifact_work_id IS NOT NULL` (`self_directed_artifact` vs `instructor_verified` Author-only RLS), dan `mentor` hanya via read-only view `learner_mentor_status`.
5. `AC-5`: Tab `Network` menampilkan *Cited By* semantik (`cites|supports|refutes|extends` + `context_excerpt`); `PublicReader` menyediakan TOC mengambang, Mini-Graph, & **1-Click Cite**.
6. `AC-6`: **Skill Constellation** memetakan ukuran node dari `mastery_tier` nyata, warna/halo dari *Vitality* (`Vibrant|Warm|Dormant|Cold`), & garis dari sitasi/tautan nyata.
7. `AC-7`: **Batas Bersih `Public Profile` vs `Workspace Settings` (`5F`):** Quick-edit bio menyimpan langsung ke DB dan tombol *Edit Profile & Privacy* mengarah ke `personal_profile`.
8. `AC-8`: **Pinned Achievement Badges & Topic Flairs (`5G`, `ADR-0034`):** Header profil menampilkan <= 6 pinned badges + <= 1 active Topic Flair (opt-in `show_achievements_publicly`) dengan Provenance Modal, sementara `Private Study Milestones` hanya di `My Learning`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** menampilkan angka sosial palsu (`0` hardcoded), menduplikasi SVG statis, self-claim `applied` tanpa `artifact_work_id`, atau menulis status `mentor` manual.

### Code Anchors
- `src/domains/community/components/{ScholarProfileView,ScholarIdentityHeader,ScholarKnowledgeJourneyPanel,ScholarConstellationAndCitations}.tsx` & `useScholarProfileController.ts` — UI & controller Profile Hub.
- `src/domains/community/shared/{api/CommunityDiscoveryService.ts,utils/reservedSlugs.ts}` & `publicUrlHelper.ts` — Agregasi jujur, proteksi slug, & URL `?v=N`.
