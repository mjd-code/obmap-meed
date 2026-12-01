import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicPreviewModal } from "@/domains/collaboration/components/PublicPreviewModal";
import {
  PublicReaderService,
  type PublicVaultInfo,
} from "@/domains/community/shared/api/PublicReaderService";
import {
  SocialWorksService,
  type PublishedWorkRow,
} from "@/domains/community/shared/api/SocialWorksService";
import {
  reconstructNotesFromSnapshot,
} from "@/domains/community/shared/hooks/usePublicReaderController";
import {
  forkArtifactWithPreset,
  type CommunityArtifactItem,
} from "@/domains/community/shared/utils/communityCatalogData";
import { buildDefaultVaultManifestV4 } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import {
  applySelectiveUpstreamSync,
  computeUpstreamDiffPreview,
  extractUpstreamNotesFromPayload,
} from "@/domains/vcs/shared/utils/upstreamSyncEngine";
import { StatusBar } from "@/domains/workspace/components/WorkspaceStatusBar";
import { useNodeStore, useUIStore, useVaultStore, type Node } from "@/global/stores";
import { PublicReader } from "@/pages/PublicReader";
import type { NoteRecord } from "@/types/collaboration";

const AUTH_MOCK = vi.hoisted(() => ({
  state: {
    user: null as { id: string; email: string } | null,
    session: null as { access_token: string } | null,
    profile: null,
    loading: false,
    signOut: async () => {},
    updatePassword: async () => ({ error: null }),
    updateProfile: async () => ({ error: null }),
    deleteAccount: async () => ({ error: null }),
    refreshProfile: async () => {},
  },
}));

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => AUTH_MOCK.state,
}));

const tick = (ms = 35) => new Promise<void>((r) => setTimeout(r, ms));

const SAMPLE_VAULT_INFO: PublicVaultInfo = {
  id: "vault-hier-1",
  name: "Epistemic Hierarchy",
  slug: "epistemic-hierarchy",
  description: "Structured root overview of epistemology notes and proof trees.",
  visibility: "public_listed",
  ownerId: "author-1",
  owner: {
    userId: "author-1",
    username: "janki",
    fullName: "Janki Scholar",
    avatarUrl: null,
  },
};

function makePublishedRecords(): NoteRecord[] {
  const now = "2026-11-24T10:00:00.000Z";
  return [
    {
      id: "note-folder-core",
      vault_id: "vault-hier-1",
      slug: "core-claims",
      title: "Core Claims",
      content: "",
      frontmatter: { type: "folder", is_folder: true, parentId: null },
      local_node_id: "dir-core",
      node_type: "folder",
      parent_note_id: null,
      parent_local_id: null,
      depth: 0,
      status: "published",
      version: 2,
      author_id: "author-1",
      created_at: now,
      updated_at: now,
    },
    {
      id: "note-child-axiom",
      vault_id: "vault-hier-1",
      slug: "axiom-one",
      title: "Axiom One",
      content: "# Axiom One\n\nVerified premise under public folder.",
      frontmatter: { type: "file", parentId: "dir-core" },
      local_node_id: "doc-axiom",
      node_type: "file",
      parent_note_id: "note-folder-core",
      parent_local_id: "dir-core",
      depth: 1,
      status: "published",
      version: 2,
      author_id: "author-1",
      created_at: now,
      updated_at: now,
    },
    {
      id: "note-root-readme",
      vault_id: "vault-hier-1",
      slug: "overview-guide",
      title: "Overview Guide",
      content: "# Overview Guide\n\nWelcome to the structured atlas.",
      frontmatter: { type: "file", parentId: null },
      local_node_id: "doc-readme",
      node_type: "file",
      parent_note_id: null,
      parent_local_id: null,
      depth: 0,
      status: "published",
      version: 2,
      author_id: "author-1",
      created_at: now,
      updated_at: now,
    },
  ];
}

function makeHierarchicalArtifact(): CommunityArtifactItem {
  const manifest = buildDefaultVaultManifestV4({
    vaultId: "upstream-vault-src",
    name: "Structured Epistemology",
    primaryMode: "atlas",
  });
  return {
    id: "art-hier-1",
    publishedWorkId: "pub-work-hier-1",
    versionNumber: 3,
    vaultId: "upstream-vault-src",
    leadNoteSlug: "deep-proof",
    title: "Structured Epistemology",
    excerpt: "Folder tree and nested proofs",
    authorName: "Janki Scholar",
    authorHandle: "@janki",
    verifiedScholar: true,
    format: "mindmap",
    lens: "atlas",
    workspaceMode: "atlas",
    presetOrigin: "community_preset",
    topic: "epistemology",
    visibility: "public_listed",
    vaultSlug: "structured-epistemology",
    vaultTitle: "Structured Epistemology",
    nodesCount: 5,
    citationsCount: 7,
    forksCount: 5,
    updatedAt: "2026-11-24",
    epistemicStatus: "evergreen",
    license: "CC BY-SA 4.0",
    svgKind: "mindmap",
    slideSummaries: [],
    markdownPreview: "# Deep Proof\n\nNested claim body.",
    yamlFrontmatter: {},
    sidraConfig: manifest,
    previewNotes: [
      {
        id: "src-f-root",
        title: "Foundations",
        slug: "foundations",
        content: "",
        tags: [],
        type: "folder",
        parentId: null,
        depth: 0,
      },
      {
        id: "src-f-sub",
        title: "Formal Proofs",
        slug: "formal-proofs",
        content: "",
        tags: [],
        type: "folder",
        parentId: "src-f-root",
        depth: 1,
      },
      {
        id: "src-f-other",
        title: "Draft Appendix",
        slug: "draft-appendix",
        content: "",
        tags: [],
        type: "folder",
        parentId: null,
        depth: 0,
      },
      {
        id: "src-n-proof",
        title: "Deep Proof",
        slug: "deep-proof",
        content: "# Deep Proof\n\nVerified formal derivation.",
        tags: ["formal"],
        type: "file",
        parentId: "src-f-sub",
        depth: 2,
      },
      {
        id: "src-n-other",
        title: "Side Remark",
        slug: "side-remark",
        content: "# Side Remark\n\nUnrelated appendix note.",
        tags: [],
        type: "file",
        parentId: "src-f-other",
        depth: 1,
      },
    ],
  };
}

describe("Fase 5E-3 PublicReader Hierarchy, Preview as Public & Hierarchical Fork/Sync", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeAll(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof HTMLElement !== "undefined" && !HTMLElement.prototype.scrollIntoView) {
      HTMLElement.prototype.scrollIntoView = () => {};
    }
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    useNodeStore.setState({ nodes: [], selectedNode: null });
    useVaultStore.setState({ currentVaultId: null });
    useUIStore.getState().closeShareDrawer();
    useUIStore.getState().setShareDrawerTab("publish");
    useUIStore.getState().setUnpublishedStatus(false, null);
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

  const mountNode = (element: React.ReactElement) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(element);
    });
  };

  it("PublicPreviewModal hides private notes/folders while navigating public hierarchy with real reader components", async () => {
    const localNodes: Node[] = [
      {
        id: "loc-f-pub",
        name: "Public Atlas",
        content: "",
        type: "folder",
        parentId: null,
        depth: 0,
        tags: [],
      },
      {
        id: "loc-n-pub",
        name: "Published Claim",
        content: "# Published Claim\n\nVisible public content.",
        type: "file",
        parentId: "loc-f-pub",
        depth: 1,
        tags: [],
      },
      {
        id: "loc-n-priv",
        name: "Top Secret Scratchpad",
        content: "---\nvisibility: private\n---\n\nNever leak this paragraph.",
        type: "file",
        parentId: "loc-f-pub",
        depth: 1,
        tags: [],
      },
    ];

    mountNode(
      <MemoryRouter>
        <PublicPreviewModal
          open={true}
          onOpenChange={() => {}}
          vaultName="Preview Vault"
          vaultSlug="preview-vault"
          ownerHandle="@janki"
          ownerName="Janki"
          nodes={localNodes}
          scope="vault"
          publicFormat="atlas"
          license="CC BY-SA 4.0"
        />
      </MemoryRouter>,
    );
    await act(async () => {
      await tick();
    });

    const hiddenBadge = document.body.querySelector('[data-testid="public-preview-hidden-count"]');
    expect(hiddenBadge?.textContent).toContain("1 private item(s) hidden");
    expect(document.body.textContent).toContain("Public Atlas");
    expect(document.body.textContent).toContain("Published Claim");
    expect(document.body.textContent).not.toContain("Top Secret Scratchpad");
    expect(document.body.textContent).not.toContain("Never leak this paragraph");
  });

  it("WorkspaceStatusBar shows Unpublished Changes pill when dirty and clicking opens Share Drawer on publish tab", async () => {
    useUIStore.getState().setUnpublishedStatus(true, 3);

    mountNode(
      <MemoryRouter>
        <StatusBar />
      </MemoryRouter>,
    );
    await act(async () => {
      await tick();
    });

    const pill = container?.querySelector(
      '[data-testid="statusbar-unpublished-changes"]',
    ) as HTMLButtonElement | null;
    expect(pill).not.toBeNull();
    expect(pill?.textContent).toContain("v3");

    await act(async () => {
      pill?.click();
    });

    expect(useUIStore.getState().shareDrawerOpen).toBe(true);
    expect(useUIStore.getState().shareDrawerTab).toBe("publish");

    await act(async () => {
      useUIStore.getState().setUnpublishedStatus(false, null);
    });
    expect(container?.querySelector('[data-testid="statusbar-unpublished-changes"]')).toBeNull();
  });

  it("PublicReader renders Vault Root Overview, Folder Aside Rail, and reconstructs ?v=N hierarchical trees", async () => {
    const records = makePublishedRecords();
    const snapshotV2: PublishedWorkRow = {
      id: "work-v2",
      vault_id: "vault-hier-1",
      author_id: "author-1",
      root_note_id: "note-folder-core",
      work_scope: "vault",
      curriculum_source_work_id: null,
      slug: "epistemic-hierarchy",
      title: "Epistemic Hierarchy",
      excerpt: "Snapshot v2 overview",
      public_format: "atlas",
      topic: "epistemology",
      license: "CC BY-SA 4.0",
      allow_citation: true,
      allow_fork: true,
      visibility: "public_listed",
      version_number: 2,
      content_sha256: "sha256-v2-tree",
      snapshot_payload: {
        nodes: [
          {
            id: "dir-core",
            name: "Core Claims",
            slug: "core-claims",
            type: "folder",
            parentId: null,
            depth: 0,
            content: "",
            tags: [],
          },
          {
            id: "doc-axiom",
            name: "Axiom One",
            slug: "axiom-one",
            type: "file",
            parentId: "dir-core",
            depth: 1,
            content: "# Axiom One v2\n\nImmutable snapshot body.",
            tags: ["epistemology"],
          },
        ],
      },
      published_at: "2026-11-24T10:00:00.000Z",
      created_at: "2026-11-24T10:00:00.000Z",
      updated_at: "2026-11-24T10:00:00.000Z",
    };

    vi.spyOn(PublicReaderService, "resolvePublicRoute").mockImplementation(async (_p1, _p2, noteParam) => ({
      status: "success",
      vault: SAMPLE_VAULT_INFO,
      notes: records,
      graph: { nodes: [], links: [] },
      activeNote: noteParam ? records.find((n) => n.slug === noteParam) : records[0],
    }));
    vi.spyOn(SocialWorksService, "listPublishedWorks").mockResolvedValue([snapshotV2]);
    vi.spyOn(SocialWorksService, "getPublishedWorkVersion").mockResolvedValue(snapshotV2);

    // 1. Vault root URL (`/:username/:vaultSlug`) renders Vault Root Overview + Aside Rail
    mountNode(
      <MemoryRouter initialEntries={["/janki/epistemic-hierarchy"]}>
        <Routes>
          <Route path="/:username/:vaultSlug" element={<PublicReader />} />
          <Route path="/:username/:vaultSlug/:noteSlug" element={<PublicReader />} />
        </Routes>
      </MemoryRouter>,
    );
    await act(async () => {
      await tick(60);
    });

    const rootOverview = container?.querySelector('[data-testid="public-vault-root-overview"]');
    expect(rootOverview).not.toBeNull();
    expect(rootOverview?.textContent).toContain("Core Claims");
    expect(rootOverview?.textContent).toContain("Overview Guide");
    expect(container?.querySelector("aside")).not.toBeNull();

    // 2. Folder URL (`/:username/:vaultSlug/:folderSlug`) renders Folder Overview alongside Aside Rail
    await act(async () => {
      root?.unmount();
      container?.remove();
    });
    root = null;
    container = null;

    mountNode(
      <MemoryRouter initialEntries={["/janki/epistemic-hierarchy/core-claims"]}>
        <Routes>
          <Route path="/:username/:vaultSlug" element={<PublicReader />} />
          <Route path="/:username/:vaultSlug/:noteSlug" element={<PublicReader />} />
        </Routes>
      </MemoryRouter>,
    );
    await act(async () => {
      await tick(60);
    });

    const folderLayout = container?.querySelector('[data-testid="public-folder-overview-layout"]');
    expect(folderLayout).not.toBeNull();
    expect(folderLayout?.querySelector("aside")).not.toBeNull();
    expect(folderLayout?.textContent).toContain("Core Claims");
    expect(folderLayout?.textContent).toContain("Axiom One");

    // 3. Direct unit check of `?v=N` hierarchical tree reconstruction
    const snapshotPayload = snapshotV2.snapshot_payload;
    if (typeof snapshotPayload !== "object" || snapshotPayload === null || Array.isArray(snapshotPayload)) {
      throw new Error("Expected a structured snapshot payload");
    }
    const reconstructed = reconstructNotesFromSnapshot(
      snapshotPayload,
      records,
      "vault-hier-1",
      "author-1",
    );
    expect(reconstructed).not.toBeNull();
    const recFolder = reconstructed?.find((n) => n.slug === "core-claims");
    const recChild = reconstructed?.find((n) => n.slug === "axiom-one");
    expect(recFolder?.node_type).toBe("folder");
    expect(recChild?.parent_local_id).toBe("dir-core");
    expect((recChild?.frontmatter as { parentId?: string })?.parentId).toBe("dir-core");
    expect(recChild?.content).toContain("Immutable snapshot body.");
  });

  it("preserves folders, parentId & ancestor folders in Hierarchical Fork and Upstream Sync", () => {
    const artifact = makeHierarchicalArtifact();

    // 1. Selective fork of a doubly nested note auto-includes both ancestor folders and excludes siblings
    const selectiveRes = forkArtifactWithPreset(artifact, {
      forkMode: "selective",
      selectedNoteSlugs: ["deep-proof"],
      forkedByUserId: "user-fork-hier",
    });
    expect(selectiveRes.ok).toBe(true);
    const forkedNodes = useNodeStore.getState().nodes;
    expect(forkedNodes.map((n) => n.name)).toEqual(["Foundations", "Formal Proofs", "Deep Proof"]);

    const rootFolder = forkedNodes.find((n) => n.name === "Foundations");
    const subFolder = forkedNodes.find((n) => n.name === "Formal Proofs");
    const childNote = forkedNodes.find((n) => n.name === "Deep Proof");
    expect(rootFolder?.type).toBe("folder");
    expect(rootFolder?.parentId).toBeNull();
    expect(rootFolder?.depth).toBe(0);
    expect(subFolder?.type).toBe("folder");
    expect(subFolder?.parentId).toBe(rootFolder?.id);
    expect(subFolder?.depth).toBe(1);
    expect(childNote?.type).toBe("file");
    expect(childNote?.parentId).toBe(subFolder?.id);
    expect(childNote?.depth).toBe(2);

    // 2. Full fork sets nodeId to a readable file node while keeping all folders & children
    const fullRes = forkArtifactWithPreset(artifact, {
      forkMode: "full",
      forkedByUserId: "user-fork-hier",
    });
    expect(fullRes.ok).toBe(true);
    const fullNodes = useNodeStore.getState().nodes;
    expect(fullNodes.find((n) => n.id === fullRes.nodeId)?.type).toBe("file");

    // 3. Upstream sync extracts `payload.nodes` hierarchy & links new child notes to added upstream folders
    const extracted = extractUpstreamNotesFromPayload(
      {
        nodes: [
          { id: "up-f1", name: "Up Chapter", slug: "up-chapter", type: "folder", parentId: null, depth: 0, content: "", tags: [] },
          { id: "up-n1", name: "Up Theorem", slug: "up-theorem", type: "file", parentId: "up-f1", depth: 1, content: "# Up Theorem", tags: [] },
        ],
      },
      "Fallback",
      "fallback",
    );
    expect(extracted[0]?.type).toBe("folder");
    expect(extracted[1]?.parentSlug).toBe("up-chapter");
    expect(extracted[1]?.depth).toBe(1);

    const report = computeUpstreamDiffPreview({
      localNodes: [
        {
          id: "loc-keep",
          name: "Local Synthesis",
          content: "# Local Synthesis",
          type: "file",
          parentId: null,
          depth: 0,
          tags: [],
        },
      ],
      baseNotes: [],
      upstreamNotes: extracted,
      currentVersion: 1,
      upstreamVersion: 2,
    });
    const synced = applySelectiveUpstreamSync({
      localNodes: [
        {
          id: "loc-keep",
          name: "Local Synthesis",
          content: "# Local Synthesis",
          type: "file",
          parentId: null,
          depth: 0,
          tags: [],
        },
      ],
      diffReport: report,
      selectedSlugs: ["up-chapter", "up-theorem"],
    });
    const addedFolder = synced.nextNodes.find((n) => n.name === "Up Chapter");
    const addedChild = synced.nextNodes.find((n) => n.name === "Up Theorem");
    expect(addedFolder?.type).toBe("folder");
    expect(addedChild?.type).toBe("file");
    expect(addedChild?.parentId).toBe(addedFolder?.id);
    expect(addedChild?.depth).toBe(1);
    expect(synced.nextNodes.some((n) => n.id === "loc-keep")).toBe(true);
  });
});
