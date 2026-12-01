import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PolicyEngine } from "@/domains/auth/shared/api/policyEngine";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { parseFrontmatter } from "@/global/utils/frontmatter";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import {
  SocialWorksService,
  type PublishedWorkRow,
} from "@/domains/community/shared/api/SocialWorksService";
import { toTopicSlug } from "@/domains/community/shared/utils/topicHubUtils";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type {
  CollaboratorRole,
  PresentationLens,
  PublishVisibility,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { computeRealNodeDiff } from "@/domains/vcs/shared/utils/vcsLiveDiff";
import {
  useNodeStore,
  useUIStore,
  useVaultStore,
  type ShareDrawerTab,
} from "@/global/stores";
import { useWorkspaceStore } from "@/global/stores/workspaceStoreFacade";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  VaultPublishService,
  computeSubtreePublishPlan,
  detectUnpublishedChanges,
  isNodePrivateForPublish,
} from "@/domains/collaboration/shared/api/VaultPublishService";
import {
  generalAccessToVisibility,
  visibilityToGeneralAccess,
  type GeneralAccessLevel,
} from "@/domains/collaboration/shared/utils/shareRoleLabels";
import { sidebarDockRegistry } from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";
import type { PublishedWorkScope, VaultMemberRole } from "@/types/collaboration";
import { slugifyPublicSegment } from "@/global/utils/publicUrl";

export interface ShareDrawerLinkItem {
  id: string;
  url: string;
  role: VaultMemberRole;
  expiresLabel: string;
}

export interface UseShareControllerOptions {
  mode?: "modal" | "popover";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  scopeOverride?: "vault" | "node";
  nodeIdOverride?: string | null;
  initialTab?: "share" | "publish";
}

function extractMarkdownExcerpt(markdown?: string): string | null {
  if (!markdown) return null;
  const body = markdown.replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/, "");
  const line = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0 && !l.startsWith("#") && !l.startsWith("```") && !l.startsWith("---"));
  if (!line) return null;
  return line.slice(0, 220);
}

export function useShareAccessVersionsController(options?: UseShareControllerOptions) {
  const mode = options?.mode ?? "modal";
  const isPopover = mode === "popover";
  const { user, profile } = useAuth();

  const storeOpen = useUIStore((s) => s.shareDrawerOpen);
  const storeTab = useUIStore((s) => s.shareDrawerTab);
  const storeScope = useUIStore((s) => s.shareDrawerScope);
  const storeNodeId = useUIStore((s) => s.shareDrawerNodeId);
  const storeCloseDrawer = useUIStore((s) => s.closeShareDrawer);
  const storeSetActiveTab = useUIStore((s) => s.setShareDrawerTab);
  const storeSetScope = useUIStore((s) => s.setShareDrawerScope);

  const [localTab, setLocalTab] = useState<"share" | "publish">(options?.initialTab ?? "share");
  const [localScope, setLocalScope] = useState<"vault" | "node">(
    options?.scopeOverride ?? (options?.nodeIdOverride ? "node" : "vault"),
  );

  const open = isPopover ? Boolean(options?.open) : storeOpen;
  const normalizedStoreTab: "share" | "publish" = storeTab === "publish" ? "publish" : "share";
  const activeTab: "share" | "publish" = isPopover ? localTab : normalizedStoreTab;
  const scope: "vault" | "node" = isPopover ? localScope : storeScope;
  const shareDrawerNodeId = isPopover ? (options?.nodeIdOverride ?? null) : storeNodeId;

  const closeDrawer = () => {
    if (isPopover) {
      options?.onOpenChange?.(false);
    } else {
      storeCloseDrawer();
    }
  };

  const setActiveTab = (tab: ShareDrawerTab) => {
    const normalized: "share" | "publish" = tab === "publish" ? "publish" : "share";
    if (isPopover) {
      setLocalTab(normalized);
    } else {
      storeSetActiveTab(normalized);
    }
  };

  const setScope = (nextScope: "vault" | "node") => {
    if (isPopover) {
      setLocalScope(nextScope);
    } else {
      storeSetScope(nextScope);
    }
  };

  const interfaceProfile = useUserPreferencesStore((s) => s.preferences.interfaceProfile);

  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const configVaultId = useSidraConfigStore((s) => s.vaultId);
  const vaultName = useSidraConfigStore((s) => s.vaultName);
  const config = useSidraConfigStore((s) => s.config);
  const patchPublishing = useSidraConfigStore((s) => s.patchPublishing);

  const nodes = useNodeStore((s) => s.nodes);
  const selectedNode = useNodeStore((s) => s.selectedNode);
  const activeLeafNodeId = useWorkspaceStore((s) => {
    const leaf = s.getActiveLeaf();
    return leaf?.view.type === "markdown" ? leaf.view.nodeId ?? null : null;
  });

  const targetNode = useMemo(() => {
    if (shareDrawerNodeId) {
      const explicit = nodes.find((n) => n.id === shareDrawerNodeId);
      if (explicit) return explicit;
    }
    if (activeLeafNodeId) {
      const openNode = nodes.find((n) => n.id === activeLeafNodeId);
      if (openNode) return openNode;
    }
    if (selectedNode) return selectedNode;
    return nodes.find((n) => n.type === "file") ?? nodes[0] ?? null;
  }, [activeLeafNodeId, nodes, selectedNode, shareDrawerNodeId]);

  const effectiveWorkScope: PublishedWorkScope =
    scope === "vault" ? "vault" : targetNode?.type === "folder" ? "folder" : "note";

  const snapshots = useWorkspaceVcsStudioStore((s) => s.snapshots);
  const latestSnapshotNodes = useWorkspaceVcsStudioStore((s) => s.latestSnapshotNodes);
  const mergeRequests = useWorkspaceVcsStudioStore((s) => s.mergeRequests);
  const accessGrants = useWorkspaceVcsStudioStore((s) => s.accessGrants);
  const activeRestoredSnapshotId = useWorkspaceVcsStudioStore((s) => s.activeRestoredSnapshotId);
  const hydrateForVault = useWorkspaceVcsStudioStore((s) => s.hydrateForVault);
  const createSnapshot = useWorkspaceVcsStudioStore((s) => s.createSnapshot);
  const rollbackSnapshot = useWorkspaceVcsStudioStore((s) => s.rollbackSnapshot);
  const submitMergeRequest = useWorkspaceVcsStudioStore((s) => s.submitMergeRequest);
  const mergeKmr = useWorkspaceVcsStudioStore((s) => s.mergeKmr);
  const grantAccess = useWorkspaceVcsStudioStore((s) => s.grantAccess);
  const updateAccessGrantRole = useWorkspaceVcsStudioStore((s) => s.updateAccessGrantRole);
  const revokeAccess = useWorkspaceVcsStudioStore((s) => s.revokeAccess);

  const [inviteHandle, setInviteHandle] = useState("");
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>("editor");
  const [timeWindow, setTimeWindow] = useState("permanent");
  const [snapLabel, setSnapLabel] = useState("");
  const [kmrTitle, setKmrTitle] = useState("");
  const [snapshotTopic, setSnapshotTopic] = useState("");
  const [curriculumSourceWorkId, setCurriculumSourceWorkId] = useState("");
  const [isPublishingSnapshot, setIsPublishingSnapshot] = useState(false);
  const [latestSnapshotWork, setLatestSnapshotWork] = useState<PublishedWorkRow | null>(null);
  const [safetyGateOpen, setSafetyGateOpen] = useState(false);
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [previewPublicOpen, setPreviewPublicOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<{
    scope: PublishedWorkScope;
    nodeId: string | null;
  } | null>(null);
  const [shareLinks, setShareLinks] = useState<ShareDrawerLinkItem[]>([]);
  const [unpublishedChanges, setUnpublishedChanges] = useState<{
    hasChanges: boolean;
    currentSha256: string | null;
  }>({ hasChanges: false, currentSha256: null });
  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: "revoke"; id: string; label: string }
    | { kind: "rollback"; id: string; label: string }
    | { kind: "merge"; id: string; label: string }
    | null
  >(null);

  const resolvedOwnerHandle = profile?.username
    ? `@${profile.username}`
    : config.access.owner_handle;
  const effectiveVaultId = currentVaultId || configVaultId || "local-default";

  const handleSafeRestore = async (snapshotId: string) => {
    await createSnapshot(
      `safety-before-restore-${Date.now().toString().slice(-4)}`,
      Math.max(1, nodes.length),
      resolvedOwnerHandle,
    );
    await rollbackSnapshot(snapshotId);
  };

  const executePendingConfirm = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === "revoke") {
      revokeAccess(pendingConfirm.id);
    } else if (pendingConfirm.kind === "rollback") {
      void handleSafeRestore(pendingConfirm.id);
    } else {
      mergeKmr(pendingConfirm.id);
    }
    setPendingConfirm(null);
  };

  const resolvedAuthorName = profile?.display_name || resolvedOwnerHandle;
  const vaultSlug = slugifyPublicSegment(vaultName) || effectiveVaultId;

  useEffect(() => {
    if (!open) return;
    const cloudVaultId =
      getVaultManager().getVault(effectiveVaultId)?.cloudId ??
      (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
    void hydrateForVault(effectiveVaultId, {
      cloudVaultId,
      isAuthenticated: Boolean(user),
    });

    if (!cloudVaultId || !user) return;
    let cancelled = false;
    void SocialWorksService.listPublishedWorks({
      vaultId: cloudVaultId,
      latestOnly: true,
      limit: 1,
    })
      .then((works) => {
        if (cancelled) return;
        const latest = works[0] ?? null;
        setLatestSnapshotWork(latest);
        if (latest?.topic) {
          setSnapshotTopic((prev) => prev || latest.topic || "");
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [effectiveVaultId, hydrateForVault, open, user]);

  useEffect(() => {
    if (!targetNode?.content) return;
    const fm = parseFrontmatter(targetNode.content);
    const currProp = fm.properties.find(
      (p) => p.key.toLowerCase() === "curriculum_source_work_id",
    );
    const currVal = typeof currProp?.value === "string" ? currProp.value.trim() : "";
    if (currVal) {
      setCurriculumSourceWorkId((prev) => prev || currVal);
    }
    const topicProp = fm.properties.find((p) => p.key.toLowerCase() === "topic");
    const topicVal = typeof topicProp?.value === "string" ? topicProp.value.trim() : "";
    if (topicVal) {
      setSnapshotTopic((prev) => prev || topicVal);
    }
  }, [targetNode?.id, targetNode?.content]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(`sidra-site-config:${effectiveVaultId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        topicSlug?: string;
        curriculumSourceWorkId?: string;
      };
      if (parsed.topicSlug?.trim()) {
        setSnapshotTopic((prev) => prev || parsed.topicSlug!.trim());
      }
      if (parsed.curriculumSourceWorkId?.trim()) {
        setCurriculumSourceWorkId((prev) => prev || parsed.curriculumSourceWorkId!.trim());
      }
    } catch {
      // Ignore malformed local site config
    }
  }, [effectiveVaultId, open]);

  const effectiveNodeId = scope === "node" && targetNode ? targetNode.id : null;
  const nodeOverride = effectiveNodeId
    ? config.publishing.node_overrides[effectiveNodeId]
    : undefined;

  const activeLens: PresentationLens =
    scope === "node" && nodeOverride?.lens
      ? nodeOverride.lens
      : config.publishing.default_lens;
  const activeVisibility: PublishVisibility =
    scope === "node" && nodeOverride?.visibility
      ? nodeOverride.visibility
      : config.publishing.visibility;

  const policySummary = useMemo(() => {
    const actor = {
      userId: user?.id ?? "local-owner",
      accountStatus: "approved" as const,
      isSuperadmin: false,
    };
    const resource = {
      ownerId: user?.id ?? "local-owner",
      visibility: activeVisibility,
    };
    return {
      canPublish: PolicyEngine.can(actor, "vault:publish", resource),
      canManageMembers: PolicyEngine.can(actor, "vault:manage_members", resource),
      isPubliclyReadable: PolicyEngine.can({ userId: null }, "note:read_public", resource),
    };
  }, [activeVisibility, user?.id]);

  const liveDiff = useMemo(
    () => computeRealNodeDiff(targetNode, latestSnapshotNodes),
    [latestSnapshotNodes, targetNode],
  );

  const updateLens = (lens: PresentationLens) => {
    const latestPub = useSidraConfigStore.getState().config.publishing;
    if (effectiveNodeId) {
      const existing = latestPub.node_overrides[effectiveNodeId];
      patchPublishing({
        node_overrides: {
          ...latestPub.node_overrides,
          [effectiveNodeId]: {
            visibility: existing?.visibility ?? latestPub.visibility,
            lens,
          },
        },
      });
      toast.success(`Public Format node "${targetNode?.name}" diatur ke ${lens}.`);
      return;
    }
    patchPublishing({ default_lens: lens });
    toast.success(`Public Format vault diatur ke ${lens}.`);
  };

  const updateVisibility = (visibility: PublishVisibility) => {
    const latestPub = useSidraConfigStore.getState().config.publishing;
    if (effectiveNodeId) {
      const existing = latestPub.node_overrides[effectiveNodeId];
      patchPublishing({
        node_overrides: {
          ...latestPub.node_overrides,
          [effectiveNodeId]: {
            visibility,
            lens: existing?.lens ?? latestPub.default_lens,
          },
        },
      });
      toast.success(`Visibilitas node "${targetNode?.name}" diatur ke ${visibility}.`);
      return;
    }
    patchPublishing({ visibility });
    const cloudId =
      getVaultManager().getVault(effectiveVaultId)?.cloudId ||
      (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
    if (user && cloudId) {
      void PublicReaderService.updateVaultVisibility(
        cloudId,
        visibility,
        latestPub.license,
      ).catch(() => undefined);
    }
    toast.success(`Visibilitas vault diatur ke ${visibility}.`);
  };

  const handleGrantAccess = () => {
    const targetLabel = scope === "node" && targetNode ? targetNode.name : vaultName;
    const res = grantAccess({
      handle: inviteHandle,
      role: inviteRole,
      scope,
      targetLabel,
      timeWindow,
    });
    if (res) setInviteHandle("");
  };

  const publishPlan = useMemo(
    () =>
      computeSubtreePublishPlan(nodes, {
        scope: effectiveWorkScope,
        rootLocalId: effectiveWorkScope === "vault" ? null : targetNode?.id ?? null,
      }),
    [effectiveWorkScope, nodes, targetNode?.id],
  );

  useEffect(() => {
    if (isPopover) return;
    const onOpenPreview = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ scope?: PublishedWorkScope; nodeId?: string | null }>
      ).detail;
      setPreviewTarget(
        detail?.scope
          ? { scope: detail.scope, nodeId: detail.nodeId ?? null }
          : null,
      );
      setPreviewPublicOpen(true);
    };
    window.addEventListener("sidra-open-public-preview", onOpenPreview);
    return () => window.removeEventListener("sidra-open-public-preview", onOpenPreview);
  }, [isPopover]);

  useEffect(() => {
    if (!open || publishPlan.includedNodes.length === 0) {
      setUnpublishedChanges({ hasChanges: false, currentSha256: null });
      return;
    }
    let cancelled = false;
    const rawTitle = effectiveWorkScope === "vault" ? vaultName : targetNode?.name ?? vaultName;
    void detectUnpublishedChanges(nodes, {
      scope: effectiveWorkScope,
      rootLocalId: effectiveWorkScope === "vault" ? null : targetNode?.id ?? null,
      title: rawTitle.trim() || "Untitled Work",
      publicFormat: activeLens,
      visibility: activeVisibility,
      lastPublishedSha256: latestSnapshotWork?.content_sha256 ?? null,
    })
      .then((res) => {
        if (!cancelled) {
          const changed = Boolean(latestSnapshotWork?.content_sha256) && res.hasChanges;
          setUnpublishedChanges({
            hasChanges: changed,
            currentSha256: res.currentSha256,
          });
          useUIStore
            .getState()
            .setUnpublishedStatus(changed, latestSnapshotWork?.version_number ?? null);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [
    activeLens,
    activeVisibility,
    effectiveWorkScope,
    latestSnapshotWork?.content_sha256,
    latestSnapshotWork?.version_number,
    nodes,
    open,
    publishPlan.includedNodes.length,
    targetNode?.id,
    targetNode?.name,
    vaultName,
  ]);

  const handleCreateSnapshot = () => {
    void createSnapshot(snapLabel, Math.max(1, nodes.length), resolvedOwnerHandle);
    setSnapLabel("");
  };

  const handlePublishWorkSnapshot = async (): Promise<PublishedWorkRow | null> => {
    if (!user?.id || !policySummary.canPublish) {
      toast.error("Sign in with publish permission to record a database snapshot.");
      return null;
    }
    if (effectiveWorkScope === "note" && targetNode && isNodePrivateForPublish(targetNode)) {
      toast.error("Notes marked visibility: private cannot be published.");
      return null;
    }
    setIsPublishingSnapshot(true);
    try {
      const cloudId =
        getVaultManager().getVault(effectiveVaultId)?.cloudId ||
        (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
      const rawTitle = scope === "node" && targetNode ? targetNode.name : vaultName;
      const targetTitle = rawTitle.trim() || "Untitled Work";
      const targetSlug = slugifyPublicSegment(targetTitle) || "work";
      const excerpt = extractMarkdownExcerpt(targetNode?.content);
      const publicNotes = nodes.filter((n) => n.type === "file" && !isNodePrivateForPublish(n));

      const res = await SocialWorksService.publishWorkSnapshot({
        authorId: user.id,
        vaultId: cloudId || effectiveVaultId,
        rootNoteId: scope === "node" ? targetNode?.id ?? null : null,
        slug: targetSlug,
        title: targetTitle,
        excerpt,
        publicFormat: activeLens,
        topic: toTopicSlug(snapshotTopic) || null,
        visibility: activeVisibility,
        license: config.publishing.license,
        allowCitation: config.publishing.allow_citation,
        allowFork: config.publishing.allow_fork,
        workScope: effectiveWorkScope,
        curriculumSourceWorkId: curriculumSourceWorkId.trim() || null,
        snapshotPayload: {
          markdown: targetNode?.content ?? "",
          title: targetTitle,
          nodesCount: publicNotes.length,
          scope,
          work_scope: effectiveWorkScope,
          root_local_id: scope === "node" ? targetNode?.id ?? null : null,
          nodes: publicNotes.map((n) => ({
            id: n.id,
            name: n.name,
            type: n.type,
            parentId: n.parentId,
            depth: n.depth,
            content: n.content,
            tags: n.tags,
          })),
          notes: publicNotes.map((n) => ({
            slug: slugifyPublicSegment(n.name) || n.id,
            title: n.name,
            content: n.content,
            tags: n.tags,
          })),
        },
      });

      if (res.work) {
        setLatestSnapshotWork(res.work);
        toast.success(`Published release v${res.work.version_number}.`);
        return res.work;
      }

      toast.error(res.error || "Failed to publish release.");
      return null;
    } finally {
      setIsPublishingSnapshot(false);
    }
  };

  const handleRequestPublish = () => {
    if (!user?.id || !policySummary.canPublish) {
      toast.error("Sign in with publish permission to publish.");
      return;
    }
    if (effectiveWorkScope === "vault" || effectiveWorkScope === "folder") {
      setSafetyGateOpen(true);
      return;
    }
    void handlePublishWorkSnapshot();
  };

  const handleConfirmTreePublish = async (): Promise<PublishedWorkRow | null> => {
    if (!user?.id || !policySummary.canPublish) {
      toast.error("Sign in with publish permission to publish.");
      return null;
    }
    setIsPublishingSnapshot(true);
    try {
      const cloudId =
        getVaultManager().getVault(effectiveVaultId)?.cloudId ||
        (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
      const rawTitle = effectiveWorkScope === "folder" && targetNode ? targetNode.name : vaultName;
      const targetTitle = rawTitle.trim() || "Untitled Work";
      const targetSlug = slugifyPublicSegment(targetTitle) || "work";
      const excerpt = extractMarkdownExcerpt(targetNode?.content);

      const res = await VaultPublishService.publishWork({
        authorId: user.id,
        vaultId: cloudId || effectiveVaultId,
        nodes,
        scope: effectiveWorkScope,
        rootLocalId: effectiveWorkScope === "folder" ? targetNode?.id ?? null : null,
        slug: targetSlug,
        title: targetTitle,
        excerpt,
        publicFormat: activeLens,
        topic: toTopicSlug(snapshotTopic) || null,
        visibility: activeVisibility,
        license: config.publishing.license,
        allowCitation: config.publishing.allow_citation,
        allowFork: config.publishing.allow_fork,
        curriculumSourceWorkId: curriculumSourceWorkId.trim() || null,
        updateVaultVisibility: effectiveWorkScope === "vault",
      });

      if (res.snapshotResult.work) {
        setLatestSnapshotWork(res.snapshotResult.work);
      }
      setSafetyGateOpen(false);
      toast.success(
        `Published ${res.plan.folderCount} folder(s) & ${res.plan.fileCount} note(s).`,
      );
      return res.snapshotResult.work ?? null;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish subtree.");
      return null;
    } finally {
      setIsPublishingSnapshot(false);
    }
  };

  const handleCreateShareLink = async (role: VaultMemberRole, expiresInHours: number) => {
    const cloudId =
      getVaultManager().getVault(effectiveVaultId)?.cloudId ||
      (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) ? effectiveVaultId : null);
    const noteUuid =
      scope === "node" && targetNode && /^[0-9a-f-]{36}$/i.test(targetNode.id)
        ? targetNode.id
        : null;
    const expiresLabel =
      expiresInHours <= 24 ? "24h" : expiresInHours <= 168 ? "7d" : "30d";

    if (user?.id && cloudId) {
      const created = await PublicReaderService.createShareLink(
        cloudId,
        noteUuid,
        role,
        user.id,
        expiresInHours,
      );
      if (created?.token) {
        const origin = typeof window !== "undefined" ? window.location.origin : "https://sidra.app";
        setShareLinks((prev) => [
          {
            id: created.token.slice(0, 8),
            url: `${origin}/share/${created.token}`,
            role,
            expiresLabel,
          },
          ...prev,
        ]);
        toast.success(`Share link created (${role}, ${expiresLabel}).`);
        return created.token;
      }
    }
    toast.info("Cloud sync required to generate remote share links.");
    return null;
  };

  const handleSubmitKmr = () => {
    submitMergeRequest({
      title: kmrTitle || `KMR: Pembaruan ${targetNode?.name ?? vaultName}`,
      authorHandle: resolvedOwnerHandle,
      sourceBranch:
        scope === "node" && targetNode ? `node/${targetNode.name}` : "patch/vault-sync",
      targetVault: vaultName,
      diffSummary: liveDiff.structureDelta,
    });
    setKmrTitle("");
  };

  const generalAccess: GeneralAccessLevel = visibilityToGeneralAccess(activeVisibility);

  const handleGeneralAccessChange = (level: GeneralAccessLevel) => {
    const nextVisibility = generalAccessToVisibility(level, activeVisibility);
    updateVisibility(nextVisibility);
  };

  const livePublicUrl = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://sidra.app";
    const cleanHandle = resolvedOwnerHandle.replace(/^@+/, "") || "author";
    if (scope === "node" && targetNode) {
      const noteSlug = slugifyPublicSegment(targetNode.name) || targetNode.id;
      return `${origin}/@${cleanHandle}/${vaultSlug}/${noteSlug}`;
    }
    return `${origin}/@${cleanHandle}/${vaultSlug}`;
  }, [resolvedOwnerHandle, scope, targetNode, vaultSlug]);

  const handleCopyActiveLink = () => {
    const urlToCopy = shareLinks[0]?.url || livePublicUrl;
    void navigator.clipboard?.writeText(urlToCopy).catch(() => undefined);
    toast.success("Link copied to clipboard.");
  };

  const handleUnpublish = () => {
    updateVisibility("private");
    toast.info("Unpublished from web. Only invited people can access it now.");
  };

  const handleOpenVersionHistory = () => {
    closeDrawer();
    const targetSide = sidebarDockRegistry.getSideForPanel("vcs", config);
    useUIStore.getState().openVersionHistory({
      scope: scope === "vault" ? "vault" : "note",
      side: targetSide,
    });
  };

  const openFullSettings = (
    subId: "vault_sharing" | "vault_members" | "vault_versions",
  ) => {
    closeDrawer();
    useWorkspaceStore.getState().openView({
      type: "settings",
      title: "Workspace Settings",
      settingsSection: subId === "vault_members" ? "vault_sharing" : subId,
    });
    useUIStore.getState().setRightSidebarOpen(true);
  };

  return {
    mode,
    open,
    activeTab: activeTab as ShareDrawerTab,
    scope,
    effectiveWorkScope,
    interfaceProfile,
    effectiveVaultId,
    vaultName,
    nodes,
    targetNode,
    publishing: config.publishing,
    activeLens,
    activeVisibility,
    generalAccess,
    livePublicUrl,
    policySummary,
    publishPlan,
    unpublishedChanges,
    safetyGateOpen,
    setSafetyGateOpen,
    diffModalOpen,
    setDiffModalOpen,
    previewPublicOpen,
    setPreviewPublicOpen,
    previewTarget,
    setPreviewTarget,
    shareLinks,
    snapshots,
    mergeRequests,
    accessGrants,
    liveDiff,
    liveMergeResult: liveDiff.mergeResult,
    activeRestoredSnapshotId,
    inviteHandle,
    setInviteHandle,
    inviteRole,
    setInviteRole,
    timeWindow,
    setTimeWindow,
    snapLabel,
    setSnapLabel,
    snapshotTopic,
    setSnapshotTopic,
    curriculumSourceWorkId,
    setCurriculumSourceWorkId,
    isPublishingSnapshot,
    latestSnapshotWork,
    resolvedOwnerHandle,
    resolvedAuthorName,
    vaultSlug,
    kmrTitle,
    setKmrTitle,
    pendingConfirm,
    setPendingConfirm,
    executePendingConfirm,
    closeDrawer,
    setActiveTab,
    setScope,
    updateLens,
    updateVisibility,
    handleGeneralAccessChange,
    patchPublishing,
    handleGrantAccess,
    updateGrantRole: updateAccessGrantRole,
    revokeAccess,
    handleCopyActiveLink,
    handleUnpublish,
    handleOpenVersionHistory,
    createSnapshot,
    handleCreateSnapshot,
    handleRequestPublish,
    handleConfirmTreePublish,
    handlePublishWorkSnapshot,
    handleCreateShareLink,
    handleSafeRestore,
    rollbackSnapshot: (id: string) => void handleSafeRestore(id),
    handleSubmitKmr,
    mergeKmr,
    openFullSettings,
  };
}
