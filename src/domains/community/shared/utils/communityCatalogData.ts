import { toast } from "sonner";
import type {
  CitationRelationType,
  ForkMode,
  SparkIntent,
} from "@/domains/auth/shared/api/policyEngine";
import { SocialWorksService } from "@/domains/community/shared/api/SocialWorksService";
import { saveVaultForkLineageSync } from "@/domains/vault/shared/api/SidraAssetsDB";
import {
  buildRemixScaffoldContent,
  normalizeNoteSlug,
  type UpstreamNoteSnapshot,
} from "@/domains/vcs/shared/utils/upstreamSyncEngine";
import type { StruggleLogEntry } from "@/domains/community/shared/utils/proofOfWorkUtils";
import {
  parseTopicSearchToken,
  toTopicSlug,
} from "@/domains/community/shared/utils/topicHubUtils";
import { useNodeStore, useVaultStore, type Node } from "@/global/stores";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { validateAppConfigJson } from "@/domains/settings/shared/utils/configSchemaValidator";
import { normalizeToVaultManifestV4 } from "@/domains/settings/shared/utils/configMigratorV3ToV4";
import {
  buildDefaultRuntimeOverlay,
  type DeepExplorerViewKind,
  type PortfolioStudyStage,
  type PresentationLens,
  type PresetOrigin,
  type PublishVisibility,
  type VaultManifestV4,
  type WorkspaceModeId,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { commitNodesAction } from "@/domains/workspace/shared/api/workspaceActions";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";

export type CommunitySvgKind =
  | "mindmap"
  | "argument-map"
  | "skill-tree"
  | "fishbone"
  | "constellation"
  | "timeline";
export type ExploreLensFilter = "all" | PresentationLens;
export type ExploreSubTab = "discover" | "following";
export type PortfolioViewKind = DeepExplorerViewKind | "tree";
export type CanonicalProfileTab = "works" | "vaults" | "courses" | "my_learning";
export type ProfileSubTab =
  | CanonicalProfileTab
  | "constellation"
  | "about"
  | "shared"
  | "private_local"
  | "workspace_views";
export type CommunityStorageOrigin =
  | "public_listed"
  | "public_unlisted"
  | "shared"
  | "cloud_private"
  | "local_folder"
  | "indexed_db";

export interface CommunityPreviewNoteSeed {
  id?: string;
  title: string;
  slug: string;
  content: string;
  tags: string[];
  type?: "file" | "folder";
  parentId?: string | null;
  parentSlug?: string | null;
  depth?: number;
}

export interface CommunityArtifactItem {
  id: string;
  publishedWorkId?: string;
  versionNumber?: number;
  contentSha256?: string;
  curriculumSourceWorkId?: string | null;
  curriculumSourceTitle?: string | null;
  curriculumSourceHandle?: string | null;
  curriculumSourceUrl?: string | null;
  struggleLog?: StruggleLogEntry[];
  sparkCountsByIntent?: Partial<Record<SparkIntent, number>>;
  vaultId?: string;
  leadNoteSlug?: string;
  title: string;
  excerpt: string;
  authorName: string;
  authorHandle: string;
  verifiedScholar: boolean;
  format: "mindmap" | "argument-map" | "course" | "article" | "template";
  lens: PresentationLens;
  workspaceMode: WorkspaceModeId;
  presetOrigin: PresetOrigin;
  topic: string;
  visibility: PublishVisibility;
  vaultSlug: string;
  vaultTitle: string;
  nodesCount: number;
  citationsCount: number;
  outgoingLinksCount?: number;
  forksCount?: number | null;
  sparksCount?: number | null;
  workSource?: "vault" | "note";
  updatedAt: string;
  epistemicStatus: string;
  license: string;
  svgKind: CommunitySvgKind;
  lmsProgress?: number;
  slideSummaries: string[];
  markdownPreview: string;
  yamlFrontmatter: Record<string, string>;
  sidraConfig: VaultManifestV4;
  previewNotes?: CommunityPreviewNoteSeed[];
}

export interface CuratedLearningPath {
  id: string;
  title: string;
  subtitle: string;
  notesLabel: string;
  modulesCount: number;
  lens: PresentationLens;
  presetOrigin: PresetOrigin;
  badge: string;
  svgKind: CommunitySvgKind;
  authorHandle: string;
  targetArtifactId: string;
}

export interface CommunityScholarRecord {
  userId?: string;
  handle: string;
  normalizedHandle: string;
  name: string;
  initials: string;
  title: string;
  headline?: string | null;
  affiliation: string | null;
  orcid: string | null;
  isMentor?: boolean;
  bio: string;
  verifiedScholar: boolean;
  avatarUrl?: string | null;
  stats: {
    citations: number;
    publishedWorks: number;
    publicVaults: number;
    followersCount?: number | null;
    lmsMastery?: number | null;
  };
}

export interface CommunityVaultItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  lens: PresentationLens;
  primaryMode: WorkspaceModeId;
  defaultDeepExplorerView: DeepExplorerViewKind;
  presetOrigin: PresetOrigin;
  origin: CommunityStorageOrigin;
  notesCount: number;
  updatedAt: string;
  topic: string;
  svgKind: CommunitySvgKind;
}

export interface PortfolioStudyItem {
  id: string;
  vaultId?: string;
  noteId?: string;
  title: string;
  noteSlug: string;
  workspaceMode: WorkspaceModeId;
  stage: PortfolioStudyStage;
  tags: string[];
  outgoingLinksCount: number;
  keyword: string;
  updatedAt: string;
  vaultTitle: string;
}

export interface CommunityCitationRecord {
  id: string;
  direction?: "incoming" | "outgoing";
  relationType?: CitationRelationType;
  contextExcerpt?: string;
  sourceWorkTitle?: string;
  targetWorkTitle?: string;
  sourceHandle: string;
  targetWikilink: string;
  vaultSlug: string;
  noteTitle: string;
  license: string;
}

export const EXPLORE_TOPICS: readonly string[] = ["Semua Topik"];

export function extractAvailableTopics(items: readonly CommunityArtifactItem[]): string[] {
  const set = new Set<string>(EXPLORE_TOPICS);
  for (const item of items) {
    if (item.topic?.trim()) set.add(item.topic.trim());
  }
  return Array.from(set);
}

/** Derives highlight learning path strip directly from available real public artifacts. */
export function buildDynamicLearningPaths(
  items: readonly CommunityArtifactItem[],
): CuratedLearningPath[] {
  const seenLenses = new Set<PresentationLens>();
  const paths: CuratedLearningPath[] = [];
  for (const item of items) {
    if (seenLenses.has(item.lens)) continue;
    seenLenses.add(item.lens);
    paths.push({
      id: `path-${item.id}`,
      title: item.title,
      subtitle: item.excerpt,
      notesLabel: `${item.nodesCount} catatan`,
      modulesCount: item.nodesCount,
      lens: item.lens,
      presetOrigin: item.presetOrigin,
      badge: `${item.workspaceMode} · ${item.presetOrigin === "community_preset" ? "Community Preset" : "Core Preset"}`,
      svgKind: item.svgKind,
      authorHandle: item.authorHandle,
      targetArtifactId: item.id,
    });
    if (paths.length >= 4) break;
  }
  return paths;
}

/** Filter artifacts for `/explore`: strictly excludes non-`public_listed` resources (AC-2). */
export function filterPublicExploreArtifacts(
  items: readonly CommunityArtifactItem[],
  opts: {
    subTab: ExploreSubTab;
    followingHandles: readonly string[];
    lens: ExploreLensFilter;
    topic: string;
    query: string;
  },
): CommunityArtifactItem[] {
  const { topicTokenSlug, remainingText } = parseTopicSearchToken(opts.query);
  const q = remainingText.toLowerCase();
  const normalizedTopicFilter =
    opts.topic !== "Semua Topik" ? toTopicSlug(opts.topic) : topicTokenSlug;
  const normalizedFollowing = new Set(opts.followingHandles.map((h) => h.toLowerCase()));
  return items.filter((item) => {
    if (item.visibility !== "public_listed") return false;
    if (opts.subTab === "following" && !normalizedFollowing.has(item.authorHandle.toLowerCase())) {
      return false;
    }
    if (opts.lens !== "all" && item.lens !== opts.lens) return false;
    if (normalizedTopicFilter && toTopicSlug(item.topic) !== normalizedTopicFilter) {
      return false;
    }
    if (!q) return true;
    const tpl = item.sidraConfig.schema.default_template;
    return [
      item.title,
      item.excerpt,
      item.authorHandle,
      item.authorName,
      item.topic,
      item.vaultTitle,
      tpl,
    ].some((f) => f.toLowerCase().includes(q));
  });
}

export interface ScopedForkOptions {
  forkMode?: ForkMode;
  selectedNoteSlugs?: string[];
  forkedByUserId?: string | null;
}

/**
 * Fork Safety (`ADR-0026` AC-3, `ADR-0032` AC-4): Always forks an artifact into a
 * brand-new Vault with pure Vault Manifest v4 `.sidra/config.json` & Scope C upstream
 * lineage (`full | selective | remix`), without touching Scope A or active local notes.
 */
export function forkArtifactWithPreset(
  artifact: CommunityArtifactItem,
  options?: ScopedForkOptions,
): {
  ok: boolean;
  vaultId?: string;
  nodeId?: string;
  forkMode?: ForkMode;
  error?: string;
} {
  const ts = Date.now();
  const forkMode: ForkMode = options?.forkMode ?? "full";
  const upstreamVersion = Math.max(1, artifact.versionNumber ?? 1);
  const slug =
    normalizeNoteSlug(artifact.vaultSlug || artifact.id || "fork") || "fork";
  const newVaultId = `fork-${slug}-${ts}`;
  const modeSuffix = forkMode === "full" ? "Fork" : forkMode === "selective" ? "Selective" : "Remix";
  const newVaultName = `${artifact.vaultTitle || artifact.title} (${modeSuffix})`;

  const { manifest: sourceManifest } = normalizeToVaultManifestV4(artifact.sidraConfig, {
    vaultId: newVaultId,
    name: newVaultName,
  });

  const forkManifest: VaultManifestV4 = {
    ...sourceManifest,
    meta: {
      ...sourceManifest.meta,
      schema_version: 4,
      vault_id: newVaultId,
      name: newVaultName,
    },
  };

  const raw = JSON.stringify(forkManifest, null, 2);
  const check = validateAppConfigJson(raw);
  if (!check.valid || !check.parsed) {
    const msg = check.errors[0]?.message ?? "Skema .sidra/config.json v4 tidak valid.";
    toast.error(`Fork dibatalkan: ${msg}`);
    return { ok: false, error: msg };
  }

  const candidateSnapshots: UpstreamNoteSnapshot[] =
    artifact.previewNotes && artifact.previewNotes.length > 0
      ? artifact.previewNotes.map((pn) => ({
          ...(pn.id ? { id: pn.id } : {}),
          slug: normalizeNoteSlug(pn.slug || pn.title),
          title: pn.title,
          content: pn.content,
          tags: [...pn.tags],
          ...(pn.type ? { type: pn.type } : {}),
          ...(pn.parentId !== undefined ? { parentId: pn.parentId } : {}),
          ...(pn.parentSlug !== undefined ? { parentSlug: pn.parentSlug } : {}),
          ...(pn.depth !== undefined ? { depth: pn.depth } : {}),
        }))
      : [
          {
            slug: normalizeNoteSlug(artifact.leadNoteSlug || artifact.title),
            title: artifact.title,
            content: artifact.markdownPreview,
            tags: [],
          },
        ];

  let chosenSnapshots = candidateSnapshots;
  if (forkMode === "selective" && options?.selectedNoteSlugs && options.selectedNoteSlugs.length > 0) {
    const wanted = new Set(options.selectedNoteSlugs.map((s) => normalizeNoteSlug(s)));
    const filtered = candidateSnapshots.filter(
      (snap) => wanted.has(snap.slug) || wanted.has(normalizeNoteSlug(snap.title)),
    );
    if (filtered.length > 0) {
      const byId = new Map<string, UpstreamNoteSnapshot>();
      const bySlug = new Map<string, UpstreamNoteSnapshot>();
      for (const snap of candidateSnapshots) {
        if (snap.id) byId.set(snap.id, snap);
        bySlug.set(snap.slug, snap);
        bySlug.set(normalizeNoteSlug(snap.title), snap);
      }

      const includedSlugs = new Set<string>(filtered.map((s) => s.slug));
      for (const match of filtered) {
        const visited = new Set<string>([match.slug]);
        let cursor: UpstreamNoteSnapshot | undefined = match;
        while (cursor && (cursor.parentId || cursor.parentSlug)) {
          const parent =
            (cursor.parentId ? byId.get(cursor.parentId) : undefined) ??
            (cursor.parentSlug ? bySlug.get(normalizeNoteSlug(cursor.parentSlug)) : undefined);
          if (!parent || visited.has(parent.slug)) break;
          visited.add(parent.slug);
          includedSlugs.add(parent.slug);
          cursor = parent;
        }
      }

      chosenSnapshots = candidateSnapshots.filter((snap) => includedSlugs.has(snap.slug));
    }
  }

  const hasFolders = chosenSnapshots.some((snap) => snap.type === "folder");
  const orderedSnapshots = hasFolders
    ? [...chosenSnapshots].sort((a, b) => {
        const aType = a.type === "folder" ? 0 : 1;
        const bType = b.type === "folder" ? 0 : 1;
        if (aType !== bType) return aType - bType;
        return (a.depth ?? 0) - (b.depth ?? 0);
      })
    : chosenSnapshots;

  const assignedIds = orderedSnapshots.map((_, idx) => `fork-${artifact.id}-${ts}-${idx}`);
  const oldIdToNewId = new Map<string, string>();
  const slugToNewId = new Map<string, string>();
  orderedSnapshots.forEach((snap, idx) => {
    if (snap.id) oldIdToNewId.set(snap.id, assignedIds[idx]);
    slugToNewId.set(snap.slug, assignedIds[idx]);
    slugToNewId.set(normalizeNoteSlug(snap.title), assignedIds[idx]);
  });

  const newNodes: Node[] = orderedSnapshots.map((snap, idx) => {
    const mappedParentId =
      (snap.parentId ? oldIdToNewId.get(snap.parentId) : undefined) ??
      (snap.parentSlug ? slugToNewId.get(normalizeNoteSlug(snap.parentSlug)) : undefined) ??
      null;
    const isFolder = snap.type === "folder";
    return {
      id: assignedIds[idx],
      name: snap.title,
      content: isFolder
        ? snap.content
        : forkMode === "remix"
          ? buildRemixScaffoldContent({
              title: snap.title,
              content: snap.content,
              sourceTitle: artifact.title,
              sourceAuthorHandle: artifact.authorHandle,
              sourceWorkId: artifact.publishedWorkId,
              upstreamVersion,
            })
          : snap.content,
      type: isFolder ? ("folder" as const) : ("file" as const),
      parentId: mappedParentId,
      depth: mappedParentId ? (typeof snap.depth === "number" ? Math.max(1, snap.depth) : 1) : 0,
      tags: Array.from(
        new Set([
          ...(snap.tags ?? []),
          artifact.lens,
          artifact.workspaceMode,
          "forked",
          `fork:${forkMode}`,
        ]),
      ),
    };
  });

  const primaryNode = newNodes.find((n) => n.type === "file") ?? newNodes[0];

  unifiedConfigEngine.patchRuntimeScopeDOverlay(
    newVaultId,
    buildDefaultRuntimeOverlay({
      primaryMode: check.parsed.mode.primary_mode,
      lens: artifact.lens,
      visibility: "private",
      license: check.parsed.meta.default_license,
    }),
  );
  unifiedConfigEngine.commitVaultManifestSync(newVaultId, check.parsed, null, {
    activate: true,
  });

  saveVaultForkLineageSync(newVaultId, {
    forkedVaultId: newVaultId,
    sourceWorkId: artifact.publishedWorkId ?? null,
    sourceVaultId: artifact.vaultId ?? null,
    sourceSlug: artifact.leadNoteSlug || artifact.vaultSlug || slug,
    sourceTitle: artifact.title,
    sourceAuthorHandle: artifact.authorHandle,
    forkMode,
    upstreamVersionNumber: upstreamVersion,
    selectedNoteSlugs:
      forkMode === "selective" ? chosenSnapshots.map((s) => s.slug) : undefined,
    baseNotes: chosenSnapshots,
    detachedAt: null,
    lastSyncedAt: null,
    createdAt: new Date(ts).toISOString(),
  });

  useVaultStore.setState({ currentVaultId: newVaultId });
  useNodeStore.getState().setNodes(newNodes);
  useNodeStore.getState().setSelectedNode(primaryNode);
  useWorkspaceStore.getState().loadVaultLayout(newVaultId);
  useWorkspaceStore.getState().openFile(primaryNode.id, primaryNode.name);
  void commitNodesAction(newNodes, false);

  if (typeof indexedDB !== "undefined") {
    void getVaultManager()
      .createCloudVault(newVaultName, false, newVaultId)
      .catch(() => undefined);
  }

  if (options?.forkedByUserId && artifact.publishedWorkId) {
    void SocialWorksService.recordVaultFork({
      sourceWorkId: artifact.publishedWorkId,
      forkedVaultId: newVaultId,
      forkedBy: options.forkedByUserId,
      forkMode,
      upstreamVersionNumber: upstreamVersion,
    }).catch(() => undefined);
  }

  toast.success(
    `"${artifact.title}" (${newNodes.length} catatan, mode ${forkMode}) di-fork ke Vault baru "${newVaultName}" tanpa mengubah preferensi pribadi Anda.`,
  );
  return { ok: true, vaultId: newVaultId, nodeId: primaryNode.id, forkMode };
}
