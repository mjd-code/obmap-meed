import { create } from "zustand";
import { persist } from "zustand/middleware";
import { toast } from "sonner";
import type { SparkIntent } from "@/domains/auth/shared/api/policyEngine";
import { SocialWorksService } from "@/domains/community/shared/api/SocialWorksService";
import {
  sanitizeSparkExcerpt,
  type LocalContextualSpark,
} from "@/domains/community/shared/utils/contextualSparksUtils";
import { useNodeStore, usePinnedVaultsStore } from "@/global/stores";
import { upsertYamlFieldsInMarkdown } from "@/domains/workspace/shared/utils/academyVaultParser";
import { updateNodeAction } from "@/domains/workspace/shared/api/workspaceActions";
import type {
  DeepExplorerViewKind,
  PortfolioStudyStage,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type {
  ExploreLensFilter,
  ExploreSubTab,
  PortfolioStudyItem,
  PortfolioViewKind,
  ProfileSubTab,
} from "@/domains/community/shared/utils/communityCatalogData";

const STAGE_ORDER: readonly PortfolioStudyStage[] = [
  "seedling",
  "budding",
  "evergreen",
  "published",
  "mastered",
];

interface CommunityState {
  subTab: ExploreSubTab;
  searchQuery: string;
  selectedLens: ExploreLensFilter;
  selectedTopic: string;
  sparkedIds: string[];
  contextualSparksByWork: Record<string, LocalContextualSpark[]>;
  bookmarkedIds: string[];
  followingHandles: string[];
  quickPeekArtifactId: string | null;

  profileSubTab: ProfileSubTab;
  isPreviewAsVisitor: boolean;
  selectedVaultHighlight: string | null;
  pinnedVaultIds: string[];
  customBioByHandle: Record<string, string>;
  portfolioViewKind: PortfolioViewKind;
  portfolioItems: PortfolioStudyItem[];

  setSubTab: (tab: ExploreSubTab) => void;
  setSearchQuery: (q: string) => void;
  setSelectedLens: (lens: ExploreLensFilter) => void;
  setSelectedTopic: (topic: string) => void;
  toggleSpark: (id: string) => void;
  toggleContextualSpark: (params: {
    artifactId: string;
    publishedWorkId?: string | null;
    userId?: string | null;
    sparkIntent: SparkIntent;
    targetNoteSlug?: string | null;
    noteExcerpt?: string | null;
    currentlyActive?: boolean;
  }) => Promise<{ active: boolean; persistedToDb: boolean }>;
  toggleBookmark: (id: string) => void;
  toggleFollow: (handle: string) => void;
  syncFollowWithDb: (followerId: string | null | undefined, targetUserId: string | null | undefined, handle: string) => Promise<void>;
  openQuickPeek: (artifactId: string) => void;
  closeQuickPeek: () => void;

  setProfileSubTab: (tab: ProfileSubTab) => void;
  togglePreviewAsVisitor: () => void;
  setSelectedVaultHighlight: (slug: string | null) => void;
  togglePinVault: (vaultId: string) => void;
  saveBioForHandle: (normalizedHandle: string, bio: string) => void;
  setPortfolioViewKind: (kind: PortfolioViewKind) => void;
  setPortfolioItems: (items: PortfolioStudyItem[]) => void;
  cyclePortfolioStage: (itemId: string) => void;
  resetCommunityStore: () => void;
}

const INITIAL_DEFAULTS = {
  subTab: "discover" as ExploreSubTab,
  searchQuery: "",
  selectedLens: "all" as ExploreLensFilter,
  selectedTopic: "Semua Topik",
  sparkedIds: [] as string[],
  contextualSparksByWork: {} as Record<string, LocalContextualSpark[]>,
  bookmarkedIds: [] as string[],
  followingHandles: [] as string[],
  quickPeekArtifactId: null as string | null,
  profileSubTab: "works" as ProfileSubTab,
  isPreviewAsVisitor: false,
  selectedVaultHighlight: null as string | null,
  customBioByHandle: {} as Record<string, string>,
  portfolioViewKind: "cards" as PortfolioViewKind,
  portfolioItems: [] as PortfolioStudyItem[],
};

export const useCommunityStore = create<CommunityState>()(
  persist(
    (set, get) => ({
      ...structuredClone(INITIAL_DEFAULTS),
      pinnedVaultIds: usePinnedVaultsStore.getState().pinnedVaultIds,

      setSubTab: (subTab) => set({ subTab }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setSelectedLens: (selectedLens) => set({ selectedLens }),
      setSelectedTopic: (selectedTopic) => set({ selectedTopic }),

      toggleSpark: (id) =>
        set({
          sparkedIds: get().sparkedIds.includes(id)
            ? get().sparkedIds.filter((x) => x !== id)
            : [...get().sparkedIds, id],
        }),

      toggleContextualSpark: async (params) => {
        const key = params.artifactId;
        const current = get().contextualSparksByWork[key] ?? [];
        const existsLocally = current.some((item) => item.intent === params.sparkIntent);
        const exists = params.currentlyActive ?? existsLocally;
        const cleanExcerpt = sanitizeSparkExcerpt(params.noteExcerpt);
        const nextList: LocalContextualSpark[] = exists
          ? current.filter((item) => item.intent !== params.sparkIntent)
          : [
              ...current,
              {
                intent: params.sparkIntent,
                targetNoteSlug: params.targetNoteSlug ?? null,
                noteExcerpt: cleanExcerpt,
                createdAt: new Date().toISOString(),
              },
            ];

        const nextMap = { ...get().contextualSparksByWork };
        if (nextList.length === 0) {
          delete nextMap[key];
        } else {
          nextMap[key] = nextList;
        }

        const sparkedIds = nextList.length > 0
          ? Array.from(new Set([...get().sparkedIds, key]))
          : get().sparkedIds.filter((x) => x !== key);

        set({ contextualSparksByWork: nextMap, sparkedIds });

        let persistedToDb = false;
        if (params.userId && params.publishedWorkId) {
          if (exists) {
            const res = await SocialWorksService.removeWorkSpark(
              params.userId,
              params.publishedWorkId,
              params.sparkIntent,
            ).catch(() => ({ removed: false }));
            persistedToDb = Boolean(res.removed);
          } else {
            const res = await SocialWorksService.upsertWorkSpark({
              userId: params.userId,
              workId: params.publishedWorkId,
              sparkIntent: params.sparkIntent,
              targetNoteSlug: params.targetNoteSlug ?? null,
              noteExcerpt: cleanExcerpt,
            }).catch(() => ({ spark: null }));
            persistedToDb = Boolean(res.spark);
          }
        }

        return { active: !exists, persistedToDb };
      },

      toggleBookmark: (id) => {
        const exists = get().bookmarkedIds.includes(id);
        set({
          bookmarkedIds: exists
            ? get().bookmarkedIds.filter((x) => x !== id)
            : [...get().bookmarkedIds, id],
        });
        toast.success(exists ? "Dihapus dari Reading List." : "Disimpan ke Reading List.");
      },

      toggleFollow: (handle) => {
        const clean = handle.startsWith("@") ? handle : `@${handle}`;
        const exists = get().followingHandles.includes(clean);
        set({
          followingHandles: exists
            ? get().followingHandles.filter((x) => x !== clean)
            : [...get().followingHandles, clean],
        });
        toast.success(exists ? `Berhenti mengikuti ${clean}.` : `Mengikuti ${clean}.`);
      },

      syncFollowWithDb: async (followerId, targetUserId, handle) => {
        get().toggleFollow(handle);
        if (followerId && targetUserId && followerId !== targetUserId) {
          await SocialWorksService.toggleFollowUser(followerId, targetUserId).catch(() => undefined);
        }
      },

      openQuickPeek: (artifactId) => set({ quickPeekArtifactId: artifactId }),
      closeQuickPeek: () => set({ quickPeekArtifactId: null }),

      setProfileSubTab: (profileSubTab) => set({ profileSubTab }),
      togglePreviewAsVisitor: () => set({ isPreviewAsVisitor: !get().isPreviewAsVisitor }),
      setSelectedVaultHighlight: (selectedVaultHighlight) => set({ selectedVaultHighlight }),

      togglePinVault: (vaultId) => {
        usePinnedVaultsStore.getState().togglePinVault(vaultId);
      },

      saveBioForHandle: (normalizedHandle, bio) => {
        set({ customBioByHandle: { ...get().customBioByHandle, [normalizedHandle]: bio } });
        toast.success("Bio profil publik diperbarui.");
      },

      setPortfolioViewKind: (portfolioViewKind) => set({ portfolioViewKind }),

      setPortfolioItems: (portfolioItems) => set({ portfolioItems }),

      cyclePortfolioStage: (itemId) => {
        const target = get().portfolioItems.find((item) => item.id === itemId);
        if (!target) return;
        const nextStage = STAGE_ORDER[(STAGE_ORDER.indexOf(target.stage) + 1) % STAGE_ORDER.length];

        if (target.noteId) {
          const vaultNode = useNodeStore.getState().nodes.find((n) => n.id === target.noteId);
          if (vaultNode) {
            const nextContent = upsertYamlFieldsInMarkdown(vaultNode.content ?? "", {
              epistemic_status: nextStage,
            });
            void updateNodeAction({ ...vaultNode, content: nextContent }, false);
          }
        }

        const updated = get().portfolioItems.map((item) =>
          item.id === itemId ? { ...item, stage: nextStage } : item,
        );
        set({ portfolioItems: updated });
        toast.info(`YAML epistemic_status "${nextStage}" diperbarui untuk ${target.noteSlug}.md.`);
      },

      resetCommunityStore: () => {
        if (typeof window !== "undefined") {
          try {
            window.localStorage.removeItem("sidra-community-prefs");
          } catch {
            // Ignore restricted storage errors.
          }
        }
        usePinnedVaultsStore.getState().resetPinnedVaults();
        set({
          ...structuredClone(INITIAL_DEFAULTS),
          pinnedVaultIds: usePinnedVaultsStore.getState().pinnedVaultIds,
        });
      },
    }),
    {
      name: "sidra-community-prefs",
      partialize: (state) => ({
        sparkedIds: state.sparkedIds,
        contextualSparksByWork: state.contextualSparksByWork,
        bookmarkedIds: state.bookmarkedIds,
        followingHandles: state.followingHandles,
        pinnedVaultIds: state.pinnedVaultIds,
        customBioByHandle: state.customBioByHandle,
        portfolioViewKind: state.portfolioViewKind,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const sharedPins = usePinnedVaultsStore.getState().pinnedVaultIds;
        if (state.pinnedVaultIds.length > 0 && sharedPins.length === 0) {
          usePinnedVaultsStore.getState().setPinnedVaultIds(state.pinnedVaultIds);
        } else {
          state.pinnedVaultIds = sharedPins;
        }
      },
    },
  ),
);

usePinnedVaultsStore.subscribe((state) => {
  if (useCommunityStore.getState().pinnedVaultIds !== state.pinnedVaultIds) {
    useCommunityStore.setState({ pinnedVaultIds: state.pinnedVaultIds });
  }
});
