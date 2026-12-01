import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { CommunityDiscoveryService } from "@/domains/community/shared/api/CommunityDiscoveryService";
import {
  SocialWorksService,
  type CrossVaultCitationRow,
} from "@/domains/community/shared/api/SocialWorksService";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import {
  buildDynamicLearningPaths,
  extractAvailableTopics,
  filterPublicExploreArtifacts,
  forkArtifactWithPreset,
  type CommunityArtifactItem,
  type ScopedForkOptions,
} from "@/domains/community/shared/utils/communityCatalogData";
import { normalizePublicHandle } from "@/domains/community/shared/utils/reservedSlugs";
import {
  buildTopicHubSummary,
  parseTopicSearchToken,
  toTopicSlug,
} from "@/domains/community/shared/utils/topicHubUtils";

/**
 * Headless controller for ExploreDirectoryView & Topic Hub (`topic:<slug>`).
 */
export function useExploreDirectoryController() {
  const navigate = useNavigate();
  const { topicSlug: routeTopicSlug } = useParams<{ topicSlug?: string }>();
  const { profile, user } = useAuth();

  const [artifacts, setArtifacts] = useState<CommunityArtifactItem[]>([]);
  const [topicCitations, setTopicCitations] = useState<CrossVaultCitationRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const subTab = useCommunityStore((s) => s.subTab);
  const searchQuery = useCommunityStore((s) => s.searchQuery);
  const selectedLens = useCommunityStore((s) => s.selectedLens);
  const selectedTopic = useCommunityStore((s) => s.selectedTopic);
  const sparkedIds = useCommunityStore((s) => s.sparkedIds);
  const bookmarkedIds = useCommunityStore((s) => s.bookmarkedIds);
  const followingHandles = useCommunityStore((s) => s.followingHandles);
  const quickPeekArtifactId = useCommunityStore((s) => s.quickPeekArtifactId);

  const setSubTab = useCommunityStore((s) => s.setSubTab);
  const setSearchQuery = useCommunityStore((s) => s.setSearchQuery);
  const setSelectedLens = useCommunityStore((s) => s.setSelectedLens);
  const setSelectedTopic = useCommunityStore((s) => s.setSelectedTopic);
  const toggleSpark = useCommunityStore((s) => s.toggleSpark);
  const toggleBookmark = useCommunityStore((s) => s.toggleBookmark);
  const toggleFollow = useCommunityStore((s) => s.toggleFollow);
  const openQuickPeek = useCommunityStore((s) => s.openQuickPeek);
  const closeQuickPeek = useCommunityStore((s) => s.closeQuickPeek);

  const ownHandle = normalizePublicHandle(profile?.username || user?.email?.split("@")[0] || "");

  const loadDirectory = useCallback(async () => {
    setIsLoading(true);
    try {
      const items = await CommunityDiscoveryService.listPublicExploreArtifacts();
      setArtifacts(items);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const availableTopics = useMemo(() => extractAvailableTopics(artifacts), [artifacts]);
  const learningPaths = useMemo(() => buildDynamicLearningPaths(artifacts), [artifacts]);

  const normalizedRouteTopic = useMemo(
    () => (routeTopicSlug ? toTopicSlug(routeTopicSlug) : null),
    [routeTopicSlug],
  );

  const activeTopicSlug = useMemo(() => {
    if (normalizedRouteTopic) return normalizedRouteTopic;
    const parsed = parseTopicSearchToken(searchQuery);
    if (parsed.topicTokenSlug) return parsed.topicTokenSlug;
    if (selectedTopic && selectedTopic !== "Semua Topik") {
      return toTopicSlug(selectedTopic) || null;
    }
    return null;
  }, [normalizedRouteTopic, searchQuery, selectedTopic]);

  const topicForFilter = useMemo(() => {
    if (normalizedRouteTopic) return normalizedRouteTopic;
    return selectedTopic;
  }, [normalizedRouteTopic, selectedTopic]);

  const filteredArtifacts = useMemo(
    () =>
      filterPublicExploreArtifacts(artifacts, {
        subTab,
        followingHandles,
        lens: selectedLens,
        topic: topicForFilter,
        query: searchQuery,
      }),
    [artifacts, followingHandles, searchQuery, selectedLens, subTab, topicForFilter],
  );

  const worksInTopic = useMemo(
    () =>
      activeTopicSlug
        ? artifacts.filter((a) => toTopicSlug(a.topic) === activeTopicSlug)
        : [],
    [activeTopicSlug, artifacts],
  );

  const topicWorkIdsKey = useMemo(
    () =>
      worksInTopic
        .map((w) => w.publishedWorkId || w.id)
        .filter(Boolean)
        .join(","),
    [worksInTopic],
  );

  useEffect(() => {
    if (!activeTopicSlug || !topicWorkIdsKey) {
      setTopicCitations([]);
      return;
    }
    let mounted = true;
    const ids = topicWorkIdsKey.split(",").filter(Boolean);
    void SocialWorksService.listTopicHubCitations(ids)
      .then((rows) => {
        if (mounted) setTopicCitations(rows);
      })
      .catch(() => {
        if (mounted) setTopicCitations([]);
      });
    return () => {
      mounted = false;
    };
  }, [activeTopicSlug, topicWorkIdsKey]);

  const topicHubSummary = useMemo(
    () =>
      activeTopicSlug
        ? buildTopicHubSummary(activeTopicSlug, worksInTopic, artifacts, topicCitations)
        : null,
    [activeTopicSlug, artifacts, topicCitations, worksInTopic],
  );

  const quickPeekArtifact = useMemo(
    () => artifacts.find((a) => a.id === quickPeekArtifactId) ?? null,
    [artifacts, quickPeekArtifactId],
  );

  const selectTopicChip = useCallback(
    (rawTopic: string) => {
      const slug = toTopicSlug(rawTopic);
      if (!slug) return;
      const matchingLabel = availableTopics.find((t) => toTopicSlug(t) === slug);
      setSelectedTopic(matchingLabel ?? slug);
      setSearchQuery(`topic:${slug}`);
    },
    [availableTopics, setSearchQuery, setSelectedTopic],
  );

  const clearTopicHub = useCallback(() => {
    setSelectedTopic("Semua Topik");
    const parsed = parseTopicSearchToken(searchQuery);
    if (parsed.topicTokenSlug) {
      setSearchQuery(parsed.remainingText);
    }
    if (normalizedRouteTopic) {
      navigate("/explore");
    }
  }, [navigate, normalizedRouteTopic, searchQuery, setSearchQuery, setSelectedTopic]);

  const resetAllFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedLens("all");
    setSelectedTopic("Semua Topik");
    setSubTab("discover");
    if (normalizedRouteTopic) {
      navigate("/explore");
    }
  }, [navigate, normalizedRouteTopic, setSearchQuery, setSelectedLens, setSelectedTopic, setSubTab]);

  const handleFork = useCallback(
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

  return {
    user,
    ownHandle,
    artifacts,
    filteredArtifacts,
    availableTopics,
    learningPaths,
    quickPeekArtifact,
    topicHubSummary,
    isLoading,
    subTab,
    searchQuery,
    selectedLens,
    selectedTopic,
    sparkedIds,
    bookmarkedIds,
    followingHandles,
    setSubTab,
    setSearchQuery,
    setSelectedLens,
    setSelectedTopic,
    toggleSpark,
    toggleBookmark,
    toggleFollow,
    openQuickPeek,
    closeQuickPeek,
    loadDirectory,
    selectTopicChip,
    clearTopicHub,
    resetAllFilters,
    handleFork,
    navigateToProfile: (handle: string) => navigate(`/@${handle}`),
  };
}
