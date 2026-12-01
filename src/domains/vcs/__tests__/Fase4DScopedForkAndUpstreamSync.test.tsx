import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-forker-1", email: "scholar@sidra.test" },
    profile: { username: "learner", display_name: "Scholar Learner" },
    loading: false,
  }),
}));
import { ExploreQuickPeekDrawer } from "@/domains/community/components/ExploreQuickPeekDrawer";
import { ShareDrawerUpstreamSyncCard } from "@/domains/collaboration/components/ShareDrawerUpstreamSyncCard";
import { SocialWorksService } from "@/domains/community/shared/api/SocialWorksService";
import {
  forkArtifactWithPreset,
  type CommunityArtifactItem,
} from "@/domains/community/shared/utils/communityCatalogData";
import { buildDefaultVaultManifestV4 } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import {
  getVaultForkLineageSync,
  saveVaultForkLineageSync,
  sidraAssetsDB,
} from "@/domains/vault/shared/api/SidraAssetsDB";
import {
  applySelectiveUpstreamSync,
  computeUpstreamDiffPreview,
} from "@/domains/vcs/shared/utils/upstreamSyncEngine";
import { en } from "@/global/i18n/en";
import { id as idDict } from "@/global/i18n/id";
import { useNodeStore, useVaultStore, type Node } from "@/global/stores";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function createSampleArtifact(): CommunityArtifactItem {
  const manifest = buildDefaultVaultManifestV4({
    vaultId: "upstream-atlas-v1",
    name: "Epistemic Cartography",
  });
  return {
    id: "work-upstream-1",
    publishedWorkId: "pub-work-uuid-1",
    versionNumber: 1,
    vaultId: "upstream-vault-uuid-1",
    leadNoteSlug: "core-claim",
    title: "Epistemic Cartography",
    excerpt: "Grounded claims and testable provenance.",
    authorName: "Dr. Sidra",
    authorHandle: "@drsidra",
    verifiedScholar: true,
    format: "mindmap",
    lens: "atlas",
    workspaceMode: "atlas",
    presetOrigin: "core_preset",
    topic: "epistemology",
    visibility: "public_listed",
    vaultSlug: "epistemic-cartography",
    vaultTitle: "Epistemic Cartography",
    nodesCount: 3,
    citationsCount: 4,
    updatedAt: "2026-11-23",
    epistemicStatus: "evergreen",
    license: "CC BY-SA 4.0",
    svgKind: "mindmap",
    sidraConfig: manifest,
    slideSummaries: ["Claims require falsification criteria."],
    markdownPreview: "# Core Claim\n\nPrimary body.",
    yamlFrontmatter: {},
    previewNotes: [
      {
        title: "Core Claim",
        slug: "core-claim",
        content: "---\nstatus: evergreen\n---\n\n# Core Claim\n\nLine 1\nLine 2\n",
        tags: ["epistemology"],
      },
      {
        title: "Evidence Ledger",
        slug: "evidence-ledger",
        content: "# Evidence Ledger\n\n## Verified Sources\n- Primary source A\n",
        tags: ["evidence"],
      },
      {
        title: "Open Objections",
        slug: "open-objections",
        content: "# Open Objections\n\n## Edge Case B\n- Pending field verification\n",
        tags: ["critique"],
      },
    ],
  };
}

describe("Fase 4D — Scoped Fork (full/selective/remix) & Non-Destructive Upstream Sync", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(async () => {
    vi.restoreAllMocks();
    await sidraAssetsDB.clearAll();
    useWorkspaceVcsStudioStore.getState().resetVcsStudio();
    useUserPreferencesStore.getState().setLocale("en");
    useUserPreferencesStore.getState().setInterfaceProfile("balanced");
    useVaultStore.getState().setCurrentVaultId("vault-initial-local");
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
  });

  const mountElement = async (element: JSX.Element) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(element);
    });
    return container;
  };

  it("supports full, selective, and remix fork modes into brand-new Schema v4 Vaults without mutating Scope A", async () => {
    const recordForkSpy = vi
      .spyOn(SocialWorksService, "recordVaultFork")
      .mockResolvedValue({ fork: null });

    const beforeScopeA = JSON.stringify(useUserPreferencesStore.getState().preferences);
    const artifact = createSampleArtifact();

    // 1. Selective fork keeps only chosen notes and records Scope C + cloud lineage
    const selRes = forkArtifactWithPreset(artifact, {
      forkMode: "selective",
      selectedNoteSlugs: ["evidence-ledger"],
      forkedByUserId: "user-forker-1",
    });
    expect(selRes.ok).toBe(true);
    expect(selRes.vaultId).toBeTruthy();
    expect(selRes.vaultId).not.toBe("vault-initial-local");
    const selNodes = useNodeStore.getState().nodes;
    expect(selNodes.map((n) => n.name)).toEqual(["Evidence Ledger"]);

    const selLineage = getVaultForkLineageSync(selRes.vaultId!);
    expect(selLineage?.forkMode).toBe("selective");
    expect(selLineage?.upstreamVersionNumber).toBe(1);
    expect(selLineage?.selectedNoteSlugs).toEqual(["evidence-ledger"]);
    expect(recordForkSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceWorkId: "pub-work-uuid-1",
        forkedVaultId: selRes.vaultId,
        forkedBy: "user-forker-1",
        forkMode: "selective",
        upstreamVersionNumber: 1,
      }),
    );

    // 2. Remix fork emits clean heading scaffolds & provenance YAML without verbatim prose dump
    const remixRes = forkArtifactWithPreset(artifact, {
      forkMode: "remix",
      forkedByUserId: "user-forker-1",
    });
    expect(remixRes.ok).toBe(true);
    const remixNodes = useNodeStore.getState().nodes;
    expect(remixNodes).toHaveLength(3);
    expect(remixNodes[1].content).toContain("fork_mode: remix");
    expect(remixNodes[1].content).toContain("## Verified Sources");
    expect(remixNodes[1].content).not.toContain("Primary source A");

    // 3. Scope A UserPreferencesStore MUST remain byte-for-byte untouched
    expect(JSON.stringify(useUserPreferencesStore.getState().preferences)).toBe(beforeScopeA);
  });

  it("computes deterministic node-level diffs and applies upstream updates non-destructively (keeping local & conflict files safe)", () => {
    const baseNotes = [
      {
        slug: "core-claim",
        title: "Core Claim",
        content: "---\nstatus: seedling\n---\n\n# Core Claim\n\nShared premise.\n",
      },
      {
        slug: "evidence-ledger",
        title: "Evidence Ledger",
        content: "# Evidence Ledger\n\nBase evidence v1.\n",
      },
    ];

    const localNodes: Node[] = [
      {
        id: "loc-1",
        name: "Core Claim",
        content: "---\nstatus: budding\n---\n\n# Core Claim\n\nMy local thesis rewrite!\n",
        type: "file",
        parentId: null,
        depth: 0,
        tags: [],
      },
      {
        id: "loc-2",
        name: "Evidence Ledger",
        content: "# Evidence Ledger\n\nBase evidence v1.\n",
        type: "file",
        parentId: null,
        depth: 0,
        tags: [],
      },
      {
        id: "loc-personal",
        name: "Personal Synthesis",
        content: "# Personal Synthesis\n\nCompletely local reflection.\n",
        type: "file",
        parentId: null,
        depth: 0,
        tags: [],
      },
    ];

    const upstreamNotes = [
      {
        slug: "core-claim",
        title: "Core Claim",
        content: "---\nstatus: evergreen\n---\n\n# Core Claim\n\nUpstream changed premise v2!\n",
      },
      {
        slug: "evidence-ledger",
        title: "Evidence Ledger",
        content: "# Evidence Ledger\n\nBase evidence v1.\nUpstream added citation C.\n",
      },
      {
        slug: "new-appendix",
        title: "New Appendix",
        content: "# New Appendix\n\nFresh upstream benchmark.\n",
      },
    ];

    const report = computeUpstreamDiffPreview({
      localNodes,
      baseNotes,
      upstreamNotes,
      currentVersion: 1,
      upstreamVersion: 2,
    });

    const bySlug = new Map(report.items.map((item) => [item.slug, item]));
    expect(bySlug.get("core-claim")?.status).toBe("conflict");
    expect(bySlug.get("core-claim")?.yamlChanges).toEqual([
      { key: "status", before: "budding", after: "evergreen" },
    ]);
    expect(bySlug.get("evidence-ledger")?.status).toBe("upstream_updated");
    expect(bySlug.get("new-appendix")?.status).toBe("upstream_added");
    expect(bySlug.get("personal-synthesis")?.status).toBe("local_only");

    // Select conflict + updated + added under non-destructive policy (`keep_local_and_copy`)
    const applied = applySelectiveUpstreamSync({
      localNodes,
      diffReport: report,
      selectedSlugs: ["core-claim", "evidence-ledger", "new-appendix", "personal-synthesis"],
      conflictPolicy: "keep_local_and_copy",
    });

    // Local conflicting file MUST remain 100% intact; sibling Upstream copy is created instead
    const localClaim = applied.nextNodes.find((n) => n.id === "loc-1");
    expect(localClaim?.content).toBe("---\nstatus: budding\n---\n\n# Core Claim\n\nMy local thesis rewrite!\n");
    const sideCopy = applied.nextNodes.find((n) => n.name === "Core Claim (Upstream v2)");
    expect(sideCopy?.content).toContain("Upstream changed premise v2!");

    // Untouched local note matches fast-forward upstream update cleanly
    const updatedEvidence = applied.nextNodes.find((n) => n.id === "loc-2");
    expect(updatedEvidence?.content).toContain("Upstream added citation C.");

    // Newly added upstream note appended & local_only note untouched
    expect(applied.nextNodes.some((n) => n.name === "New Appendix")).toBe(true);
    expect(applied.nextNodes.find((n) => n.id === "loc-personal")?.content).toBe(
      "# Personal Synthesis\n\nCompletely local reflection.\n",
    );
  });

  it("renders ExploreScopedForkControls in ExploreQuickPeekDrawer and executes Restore Point + Sync + Detach in ShareDrawerUpstreamSyncCard", async () => {
    const artifact = createSampleArtifact();
    const onForkSpy = vi.fn();

    const drawerHost = await mountElement(
      <MemoryRouter>
        <ExploreQuickPeekDrawer
          artifact={artifact}
          isFollowing={false}
          onClose={() => {}}
          onForkWithPreset={onForkSpy}
          onToggleFollow={() => {}}
        />
      </MemoryRouter>,
    );

    const selectiveBtn = document.body.querySelector('[data-fork-mode="selective"]') as HTMLButtonElement;
    expect(selectiveBtn).not.toBeNull();
    await act(async () => {
      selectiveBtn.click();
    });

    const coreCheckbox = document.body.querySelector('[data-selective-note="core-claim"]') as HTMLInputElement;
    expect(coreCheckbox).not.toBeNull();
    await act(async () => {
      coreCheckbox.click(); // uncheck core-claim, keep evidence-ledger & open-objections
    });

    const forkBtn = document.body.querySelector('[data-action="fork-with-preset"]') as HTMLButtonElement;
    await act(async () => {
      forkBtn.click();
    });
    expect(onForkSpy).toHaveBeenCalledWith(
      artifact,
      expect.objectContaining({
        forkMode: "selective",
        selectedNoteSlugs: ["evidence-ledger", "open-objections"],
      }),
    );

    await act(async () => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
    void drawerHost;

    // Now test ShareDrawerUpstreamSyncCard: Restore Point creation BEFORE apply, Rollback & Detach
    const forkVaultId = "fork-vault-sync-test";
    useVaultStore.getState().setCurrentVaultId(forkVaultId);
    useNodeStore.getState().setNodes([
      {
        id: "sync-node-1",
        name: "Core Claim",
        content: "# Core Claim\n\nInitial v1\n",
        type: "file",
        parentId: null,
        depth: 0,
        tags: [],
      },
    ]);
    saveVaultForkLineageSync(forkVaultId, {
      forkedVaultId: forkVaultId,
      sourceWorkId: "pub-work-uuid-1",
      sourceVaultId: "upstream-vault-uuid-1",
      sourceSlug: "core-claim",
      sourceTitle: "Epistemic Cartography",
      sourceAuthorHandle: "@drsidra",
      forkMode: "full",
      upstreamVersionNumber: 1,
      baseNotes: [
        { slug: "core-claim", title: "Core Claim", content: "# Core Claim\n\nInitial v1\n" },
      ],
      detachedAt: null,
      lastSyncedAt: null,
      createdAt: new Date().toISOString(),
    });

    vi.spyOn(SocialWorksService, "fetchLatestPublishedWorkForUpstream").mockResolvedValue({
      id: "pub-work-uuid-2",
      author_id: "author-1",
      vault_id: "upstream-vault-uuid-1",
      root_note_id: null,
      slug: "core-claim",
      title: "Epistemic Cartography",
      excerpt: "Updated v2",
      public_format: "atlas",
      topic: "epistemology",
      visibility: "public_listed",
      license: "CC BY-SA 4.0",
      allow_citation: true,
      allow_fork: true,
      version_number: 2,
      content_sha256: "a".repeat(64),
      curriculum_source_work_id: null,
      snapshot_payload: {
        notes: [
          {
            slug: "core-claim",
            title: "Core Claim",
            content: "# Core Claim\n\nInitial v1\nNew v2 paragraph.\n",
            tags: ["epistemology"],
          },
        ],
      },
      published_at: "2026-11-23T10:00:00Z",
      created_at: "2026-11-23T10:00:00Z",
      updated_at: "2026-11-23T10:00:00Z",
    });
    const updateUpstreamVerSpy = vi
      .spyOn(SocialWorksService, "updateVaultForkUpstreamVersion")
      .mockResolvedValue({ fork: null });
    const detachSpy = vi
      .spyOn(SocialWorksService, "detachVaultFork")
      .mockResolvedValue({ fork: null });

    const beforeScopeA = JSON.stringify(useUserPreferencesStore.getState().preferences);
    const syncHost = await mountElement(
      <ShareDrawerUpstreamSyncCard
        vaultId={forkVaultId}
        authorHandle="@learner"
        createSnapshot={useWorkspaceVcsStudioStore.getState().createSnapshot}
      />,
    );

    const checkBtn = syncHost.querySelector('[data-testid="upstream-check-btn"]') as HTMLButtonElement;
    await act(async () => {
      checkBtn.click();
    });

    expect(syncHost.querySelector('[data-upstream-diff-slug="core-claim"]')).not.toBeNull();

    const applyBtn = syncHost.querySelector('[data-testid="upstream-apply-btn"]') as HTMLButtonElement;
    await act(async () => {
      applyBtn.click();
    });

    // Verify Restore Point created BEFORE sync and pre-sync snapshot can rollback cleanly
    const snaps = useWorkspaceVcsStudioStore.getState().snapshots;
    expect(snaps.some((s) => s.label === "restore-before-upstream-v2")).toBe(true);
    expect(useNodeStore.getState().nodes[0]?.content).toContain("New v2 paragraph.");
    expect(updateUpstreamVerSpy).toHaveBeenCalledWith(forkVaultId, 2);

    const restoreSnap = snaps.find((s) => s.label === "restore-before-upstream-v2")!;
    await act(async () => {
      await useWorkspaceVcsStudioStore.getState().rollbackSnapshot(restoreSnap.id);
    });
    expect(useNodeStore.getState().nodes[0]?.content).toBe("# Core Claim\n\nInitial v1\n");

    // Detach Fork marks detachedAt in Scope C + cloud and preserves all local notes
    const detachBtn = syncHost.querySelector('[data-testid="upstream-detach-btn"]') as HTMLButtonElement;
    await act(async () => {
      detachBtn.click();
    });
    expect(getVaultForkLineageSync(forkVaultId)?.detachedAt).toBeTruthy();
    expect(detachSpy).toHaveBeenCalledWith(forkVaultId);
    expect(useNodeStore.getState().nodes[0]?.content).toBe("# Core Claim\n\nInitial v1\n");
    expect(JSON.stringify(useUserPreferencesStore.getState().preferences)).toBe(beforeScopeA);
  });

  it("keeps 100% EN/ID key parity for Fase 4D keys", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(idDict).sort());
    expect(en["help.scoped-fork.title"]).toBeTruthy();
    expect(idDict["help.upstream-sync.title"]).toBeTruthy();
  });
});
