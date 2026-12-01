import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import {
  CommunityDiscoveryService,
  type ScholarProfileBundle,
} from "@/domains/community/shared/api/CommunityDiscoveryService";
import type { VaultScopeFilter } from "@/domains/dashboard/shared/hooks/useDashboardVaultController";
import type { KnowledgeSubView } from "@/domains/community/components/ScholarKnowledgeJourneyPanel";
import {
  forkArtifactWithPreset,
  type CanonicalProfileTab,
  type CommunityArtifactItem,
  type ProfileSubTab,
  type ScopedForkOptions,
} from "@/domains/community/shared/utils/communityCatalogData";
import { isReservedSlug, normalizePublicHandle } from "@/domains/community/shared/utils/reservedSlugs";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { sidraAssetsDB } from "@/domains/vault/shared/api/SidraAssetsDB";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";

const OWNER_ONLY_TABS: ReadonlySet<ProfileSubTab> = new Set([
  "shared",
  "private_local",
  "workspace_views",
  "my_learning",
]);

function normalizeProfileTab(raw: ProfileSubTab): {
  tab: CanonicalProfileTab;
  vaultScope?: VaultScopeFilter;
  knowledgeSubView?: KnowledgeSubView;
} {
  if (raw === "shared") return { tab: "vaults", vaultScope: "shared" };
  if (raw === "private_local" || raw === "workspace_views") {
    return { tab: "vaults", vaultScope: raw === "private_local" ? "private_local" : undefined };
  }
  if (raw === "constellation") return { tab: "courses", knowledgeSubView: "constellation" };
  if (raw === "about") return { tab: "courses", knowledgeSubView: "citations" };
  if (raw === "vaults" || raw === "courses" || raw === "my_learning") return { tab: raw };
  return { tab: "works" };
}

const EMPTY_BUNDLE: ScholarProfileBundle = {
  scholar: null,
  publicVaults: [],
  sharedVaults: [],
  privateLocalVaults: [],
  works: [],
  academyNodes: [],
  academyStatuses: {},
  constellationGraph: { nodes: [], links: [] },
  constellationNotes: [],
  citations: [],
  portfolioItems: [],
  enrollments: [],
  learnerProgress: [],
  mentorStatus: null,
};

export function useScholarProfileController(rawHandle: string) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile } = useAuth();
  const [knowledgeSubView, setKnowledgeSubView] = useState<KnowledgeSubView>("academy");
  const [preferredVaultScope, setPreferredVaultScope] = useState<VaultScopeFilter>("all");

  const profileSubTab = useCommunityStore((s) => s.profileSubTab);
  const isPreviewAsVisitor = useCommunityStore((s) => s.isPreviewAsVisitor);
  const selectedVaultHighlight = useCommunityStore((s) => s.selectedVaultHighlight);
  const pinnedVaultIds = useCommunityStore((s) => s.pinnedVaultIds);
  const customBioByHandle = useCommunityStore((s) => s.customBioByHandle);
  const followingHandles = useCommunityStore((s) => s.followingHandles);
  const quickPeekArtifactId = useCommunityStore((s) => s.quickPeekArtifactId);
  const portfolioViewKind = useCommunityStore((s) => s.portfolioViewKind);
  const portfolioItems = useCommunityStore((s) => s.portfolioItems);

  const setProfileSubTab = useCommunityStore((s) => s.setProfileSubTab);
  const togglePreviewAsVisitor = useCommunityStore((s) => s.togglePreviewAsVisitor);
  const setSelectedVaultHighlight = useCommunityStore((s) => s.setSelectedVaultHighlight);
  const togglePinVault = useCommunityStore((s) => s.togglePinVault);
  const saveBioForHandle = useCommunityStore((s) => s.saveBioForHandle);
  const syncFollowWithDb = useCommunityStore((s) => s.syncFollowWithDb);
  const openQuickPeek = useCommunityStore((s) => s.openQuickPeek);
  const closeQuickPeek = useCommunityStore((s) => s.closeQuickPeek);
  const setPortfolioViewKind = useCommunityStore((s) => s.setPortfolioViewKind);
  const setPortfolioItems = useCommunityStore((s) => s.setPortfolioItems);
  const cyclePortfolioStage = useCommunityStore((s) => s.cyclePortfolioStage);

  const normalizedHandle = normalizePublicHandle(rawHandle);
  const isReserved = !normalizedHandle || isReservedSlug(normalizedHandle);
  const loggedInHandle = normalizePublicHandle(
    profile?.username || user?.email?.split("@")[0] || "",
  );
  const isOwner = Boolean(!isReserved && loggedInHandle && loggedInHandle === normalizedHandle);
  const effectiveVisitorView = !isOwner || isPreviewAsVisitor;

  const [bundle, setBundle] = useState<ScholarProfileBundle>(EMPTY_BUNDLE);
  const [isLoading, setIsLoading] = useState<boolean>(!isReserved);

  const loadProfile = useCallback(async () => {
    if (isReserved) {
      setBundle(EMPTY_BUNDLE);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const next = await CommunityDiscoveryService.loadScholarProfileData({
        normalizedHandle,
        isOwner,
        viewerUserId: user?.id ?? null,
        viewerProfile: profile
          ? {
              ...profile,
              preferences:
                typeof profile.preferences === "object" &&
                profile.preferences !== null &&
                !Array.isArray(profile.preferences)
                  ? profile.preferences
                  : null,
            }
          : null,
      });
      setBundle(next);
      setPortfolioItems(next.portfolioItems);
    } catch {
      setBundle(EMPTY_BUNDLE);
    } finally {
      setIsLoading(false);
    }
  }, [isOwner, isReserved, normalizedHandle, profile, setPortfolioItems, user?.id]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const tabParam = searchParams.get("tab") as ProfileSubTab | null;
    if (tabParam && tabParam !== profileSubTab) {
      const normalized = normalizeProfileTab(tabParam);
      setProfileSubTab(normalized.tab);
      if (normalized.vaultScope) setPreferredVaultScope(normalized.vaultScope);
      if (normalized.knowledgeSubView) setKnowledgeSubView(normalized.knowledgeSubView);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const normalized = normalizeProfileTab(profileSubTab);
    if (normalized.tab !== profileSubTab) {
      setProfileSubTab(normalized.tab);
      if (normalized.vaultScope) setPreferredVaultScope(normalized.vaultScope);
      if (normalized.knowledgeSubView) setKnowledgeSubView(normalized.knowledgeSubView);
    }
  }, [profileSubTab, setProfileSubTab]);

  useEffect(() => {
    if (effectiveVisitorView && OWNER_ONLY_TABS.has(profileSubTab)) {
      setProfileSubTab("works");
    }
  }, [effectiveVisitorView, profileSubTab, setProfileSubTab]);

  const resolvedNormalized = normalizeProfileTab(profileSubTab);
  const activeTab: CanonicalProfileTab =
    effectiveVisitorView && resolvedNormalized.tab === "my_learning"
      ? "works"
      : resolvedNormalized.tab;

  const selectProfileTab = useCallback(
    (nextTab: ProfileSubTab) => {
      const mapped = normalizeProfileTab(nextTab);
      setProfileSubTab(mapped.tab);
      if (mapped.vaultScope) setPreferredVaultScope(mapped.vaultScope);
      if (mapped.knowledgeSubView) setKnowledgeSubView(mapped.knowledgeSubView);
      const nextParams = new URLSearchParams(searchParams);
      if (mapped.tab === "works") nextParams.delete("tab");
      else nextParams.set("tab", mapped.tab);
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setProfileSubTab, setSearchParams],
  );

  const resolvedBio = bundle.scholar
    ? (customBioByHandle[normalizedHandle] ?? bundle.scholar.bio)
    : "";

  const visibleWorks = useMemo(
    () =>
      bundle.works.filter(
        (a) =>
          a.visibility === "public_listed" &&
          (!selectedVaultHighlight || a.vaultSlug === selectedVaultHighlight),
      ),
    [bundle.works, selectedVaultHighlight],
  );

  const quickPeekArtifact = useMemo(
    () => bundle.works.find((a) => a.id === quickPeekArtifactId) ?? null,
    [bundle.works, quickPeekArtifactId],
  );

  const handleSaveBio = useCallback(
    (nextBio: string) => saveBioForHandle(normalizedHandle, nextBio),
    [normalizedHandle, saveBioForHandle],
  );

  const handleForkArtifact = useCallback(
    (artifact: CommunityArtifactItem, options?: ScopedForkOptions) => {
      const res = forkArtifactWithPreset(artifact, {
        ...options,
        forkedByUserId: options?.forkedByUserId ?? user?.id ?? null,
      });
      if (res.ok) {
        closeQuickPeek();
        navigate("/editor");
      }
    },
    [closeQuickPeek, navigate, user?.id],
  );

  const openEditor = useCallback(
    async (vaultId?: string) => {
      if (vaultId) {
        const manager = getVaultManager();
        if (manager.getVault(vaultId)) {
          await manager.switchVault(vaultId);
        }
      }
      navigate("/editor");
    },
    [navigate],
  );

  const openNoteInEditor = useCallback(
    async (vaultId: string | undefined, nodeId: string, nodeTitle: string) => {
      if (vaultId) {
        const manager = getVaultManager();
        if (manager.getVault(vaultId) && manager.getActiveVault()?.id !== vaultId) {
          await manager.switchVault(vaultId);
        }
      }
      useWorkspaceStore.getState().openFile(nodeId, nodeTitle, "tab");
      navigate("/editor");
    },
    [navigate],
  );

  const openAccountSettings = useCallback(
    () => navigate("/settings/personal/personal_profile"),
    [navigate],
  );

  const openVaultReader = useCallback(
    (vaultSlug: string) => navigate(`/${normalizedHandle}/${vaultSlug}`),
    [navigate, normalizedHandle],
  );

  const allKnownVaultNames = useMemo(
    () =>
      [...bundle.publicVaults, ...bundle.sharedVaults, ...bundle.privateLocalVaults].map(
        (v) => v.title,
      ),
    [bundle.privateLocalVaults, bundle.publicVaults, bundle.sharedVaults],
  );

  const localMasteredCount = useMemo(() => {
    if (!isOwner) return 0;
    const activeVaultId = getVaultManager().getActiveVault()?.id || "local-default";
    const progressMap = sidraAssetsDB.getLearnerProgressSync(activeVaultId);
    return Object.values(progressMap).filter((p) => p.status === "mastered").length;
  }, [isOwner]);

  const handleToggleFollow = useCallback(
    (handle: string) => {
      void syncFollowWithDb(user?.id ?? null, bundle.scholar?.userId ?? null, handle);
    },
    [bundle.scholar?.userId, syncFollowWithDb, user?.id],
  );

  return {
    isLoading,
    scholar: bundle.scholar,
    isOwner,
    effectiveVisitorView,
    isPreviewAsVisitor,
    activeTab,
    resolvedBio,
    pinnedVaultIds,
    followingHandles,
    selectedVaultHighlight,
    publicVaults: bundle.publicVaults,
    sharedVaults: bundle.sharedVaults,
    privateLocalVaults: bundle.privateLocalVaults,
    visibleWorks,
    quickPeekArtifact,
    portfolioViewKind,
    portfolioItems: portfolioItems.length > 0 ? portfolioItems : bundle.portfolioItems,
    masteryPct: bundle.scholar?.stats.lmsMastery ?? null,
    academyNodes: bundle.academyNodes,
    academyStatuses: bundle.academyStatuses,
    constellationGraph: bundle.constellationGraph,
    constellationNotes: bundle.constellationNotes,
    citations: bundle.citations,
    enrollments: bundle.enrollments ?? [],
    learnerProgress: bundle.learnerProgress ?? [],
    mentorStatus: bundle.mentorStatus ?? null,
    localMasteredCount,
    allKnownVaultNames,
    knowledgeSubView,
    setKnowledgeSubView,
    preferredVaultScope,
    setPreferredVaultScope,
    reloadProfile: loadProfile,
    setProfileSubTab: selectProfileTab,
    togglePreviewAsVisitor,
    setSelectedVaultHighlight,
    togglePinVault,
    toggleFollow: handleToggleFollow,
    openQuickPeek,
    closeQuickPeek,
    setPortfolioViewKind,
    cyclePortfolioStage,
    handleSaveBio,
    handleForkArtifact,
    openEditor: (vaultId?: string) => void openEditor(vaultId),
    openNoteInEditor: (vaultId: string | undefined, nodeId: string, title: string) =>
      void openNoteInEditor(vaultId, nodeId, title),
    openAccountSettings,
    openVaultReader,
  };
}
