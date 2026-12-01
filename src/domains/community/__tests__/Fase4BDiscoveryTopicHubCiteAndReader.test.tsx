import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareModal } from "@/domains/collaboration/components/ShareModal";
import { CommunityDiscoveryService } from "@/domains/community/shared/api/CommunityDiscoveryService";
import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import {
  SocialWorksService,
  type PublishedWorkRow,
} from "@/domains/community/shared/api/SocialWorksService";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import { buildCitationBundle } from "@/domains/community/shared/utils/citationFormatter";
import type { CommunityArtifactItem } from "@/domains/community/shared/utils/communityCatalogData";
import {
  buildLocalNeighborhoodGraph,
  extractMarkdownToc,
} from "@/domains/community/shared/utils/markdownTocExtractor";
import { buildDefaultVaultManifestV4 } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useNodeStore, useUIStore, useVaultStore, type Node } from "@/global/stores";
import { PublicReader } from "@/pages/PublicReader";

const AUTH_MOCK = vi.hoisted(() => ({
  state: {
    user: null as { id: string; email: string } | null,
    session: null as { access_token: string } | null,
    profile: null as {
      id: string;
      user_id: string;
      username: string;
      email: string;
      display_name: string;
      bio: string;
      headline?: string | null;
      affiliation?: string | null;
      orcid_id?: string | null;
      is_public: boolean;
      avatar_url: string | null;
      account_status: "approved";
      preferences: Record<string, unknown>;
      email_verified: boolean;
      created_at: string;
      updated_at: string;
    } | null,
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

const tick = (ms = 30) => new Promise<void>((r) => setTimeout(r, ms));

function setInputValue(input: HTMLInputElement, value: string) {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  desc?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function makeSampleWorkArtifact(
  id: string,
  title: string,
  topic: string,
  authorHandle: string,
  versionNumber = 2,
): CommunityArtifactItem {
  return {
    id,
    publishedWorkId: id,
    versionNumber,
    contentSha256: "deadbeef1234567890",
    vaultId: `vault-${id}`,
    leadNoteSlug: id,
    title,
    excerpt: `${title} summary`,
    authorName: authorHandle.replace(/^@/, "").toUpperCase(),
    authorHandle,
    verifiedScholar: true,
    format: "article",
    lens: "publication",
    workspaceMode: "atlas",
    presetOrigin: "community_preset",
    topic,
    visibility: "public_listed",
    vaultSlug: `vault-${id}`,
    vaultTitle: `Vault ${title}`,
    nodesCount: 6,
    citationsCount: 3,
    forksCount: 2,
    sparksCount: 1,
    workSource: "note",
    updatedAt: "2026-11-23T00:00:00Z",
    epistemicStatus: "evergreen",
    license: "CC BY-SA 4.0",
    svgKind: "argument-map",
    slideSummaries: [`Thesis on ${topic}`],
    markdownPreview: `# ${title}\n\nClaims and counterclaims.`,
    yamlFrontmatter: { template: "evidential-essay" },
    sidraConfig: buildDefaultVaultManifestV4({
      vaultId: `vault-${id}`,
      name: `Vault ${title}`,
      primaryMode: "atlas",
    }),
  };
}

describe("Fase 4B: DB Wiring, Topic Hub, 1-Click Cite, & PublicReader TOC/Mini-Graph", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    AUTH_MOCK.state.user = null;
    AUTH_MOCK.state.profile = null;
    useCommunityStore.setState({
      subTab: "discover",
      searchQuery: "",
      selectedLens: "all",
      selectedTopic: "Semua Topik",
      quickPeekArtifactId: null,
      followingHandles: [],
    });
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("1. citationFormatter produces all 5 formats with deterministic ?v=N permalink", () => {
    const bundle = buildCitationBundle({
      authorName: "Dr. Aria Senja",
      authorHandle: "@aria",
      title: "Foundations of Honest Epistemology",
      vaultSlug: "epistemology-atlas",
      vaultTitle: "Epistemology Atlas",
      noteSlug: "foundations",
      versionNumber: 2,
      license: "CC BY-SA 4.0",
      updatedAt: "2026-11-23T00:00:00Z",
      origin: "https://sidra.app",
    });

    expect(bundle.canonicalPath).toBe("/aria/epistemology-atlas/foundations?v=2");
    expect(bundle.fullUrl).toBe("https://sidra.app/aria/epistemology-atlas/foundations?v=2");
    expect(bundle.wikilink).toBe("[[@aria/epistemology-atlas/foundations]]");
    expect(bundle.formats.sidra).toContain("[[@aria/epistemology-atlas/foundations]] (v2)");
    expect(bundle.formats.apa).toContain("Dr. Aria Senja (2026). Foundations of Honest Epistemology (v2).");
    expect(bundle.formats.mla).toContain('Dr. Aria Senja. "Foundations of Honest Epistemology." Epistemology Atlas, version 2, 2026');
    expect(bundle.formats.chicago).toContain('Dr. Aria Senja. 2026. "Foundations of Honest Epistemology." Epistemology Atlas (v2).');
    expect(bundle.formats.bibtex).toContain("version = {2},");
    expect(bundle.formats.bibtex).toContain("url = {https://sidra.app/aria/epistemology-atlas/foundations?v=2}");
  });

  it("2. extractMarkdownToc ignores frontmatter/code fences & buildLocalNeighborhoodGraph isolates 1-hop ego links", () => {
    const markdown = [
      "---",
      "title: Ignored Frontmatter",
      "# Not A Heading",
      "---",
      "# Overview",
      "```md",
      "# Code Fence Heading",
      "```",
      "## Evidence Chain",
      "### Counterclaim",
      "# Overview",
    ].join("\n");

    const toc = extractMarkdownToc(markdown);
    expect(toc).toEqual([
      { id: "overview", level: 1, text: "Overview" },
      { id: "evidence-chain", level: 2, text: "Evidence Chain" },
      { id: "counterclaim", level: 3, text: "Counterclaim" },
      { id: "overview-2", level: 1, text: "Overview" },
    ]);

    const local = buildLocalNeighborhoodGraph(
      {
        nodes: [
          { id: "n1", name: "Anchor", content: "", type: "file", parentId: null, depth: 0, tags: [] },
          { id: "n2", name: "Source", content: "", type: "file", parentId: null, depth: 0, tags: [] },
          { id: "n3", name: "Child", content: "", type: "file", parentId: null, depth: 0, tags: [] },
          { id: "n4", name: "Far Hop", content: "", type: "file", parentId: null, depth: 0, tags: [] },
        ],
        links: [
          { source: "n2", target: "n1", type: "semantic" },
          { source: "n1", target: "n3", type: "hierarchy" },
          { source: "n3", target: "n4", type: "semantic" },
        ],
      },
      "n1",
    );

    expect(local.centerNode?.id).toBe("n1");
    expect(local.neighbors.map((n) => `${n.node.id}:${n.direction}`)).toEqual([
      "n2:incoming",
      "n3:hierarchy",
    ]);
    expect(local.subgraph.nodes.map((n) => n.id)).not.toContain("n4");
  });

  it("3. Topic Hub (/explore/topic/epistemology) filters semantic citations & QuickPeek copies 5-format citations", async () => {
    const workA = makeSampleWorkArtifact("work-a", "Evidential Foundations", "epistemology", "@aria", 2);
    const workB = makeSampleWorkArtifact("work-b", "Pragmatic Fallibilism", "epistemology", "@budi", 1);

    vi.spyOn(CommunityDiscoveryService, "listPublicExploreArtifacts").mockResolvedValue([workA, workB]);
    vi.spyOn(SocialWorksService, "listTopicHubCitations").mockResolvedValue([
      {
        id: "cit-sup",
        created_by: "u-aria",
        source_work_id: "work-a",
        target_work_id: "work-b",
        relation_type: "supports",
        context_excerpt: "Corroborates empirical calibration.",
        created_at: "2026-11-23T00:00:00Z",
      },
      {
        id: "cit-ref",
        created_by: "u-budi",
        source_work_id: "work-b",
        target_work_id: "work-a",
        relation_type: "refutes",
        context_excerpt: "Challenges strong foundationalist axioms.",
        created_at: "2026-11-23T00:00:00Z",
      },
    ]);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/explore/topic/epistemology"]}>
          <Routes>
            <Route path="/explore/topic/:topicSlug" element={<PublicReader mode="explore" />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick(40);
    });

    const hub = container.querySelector('[data-testid="explore-topic-hub-panel"]');
    expect(hub).not.toBeNull();
    expect(hub?.textContent).toContain("topic:epistemology");
    expect(hub?.textContent).toContain("2 Works");
    expect(hub?.textContent).toContain("2 Claims");

    await act(async () => {
      hub?.querySelector<HTMLButtonElement>('button[data-topic-relation="refutes"]')?.click();
    });
    expect(hub?.querySelectorAll("[data-topic-claim-id]").length).toBe(1);
    expect(hub?.textContent).toContain("Challenges strong foundationalist axioms.");
    expect(hub?.textContent).not.toContain("Corroborates empirical calibration.");

    await act(async () => {
      const cardTrigger = container.querySelector<HTMLButtonElement>("article button");
      cardTrigger?.click();
      await tick(20);
    });

    const citePanel = document.body.querySelector('[data-testid="cite-work-panel"]');
    expect(citePanel).not.toBeNull();
    expect(citePanel?.textContent).toContain("Pinned v2");

    await act(async () => {
      citePanel?.querySelector<HTMLButtonElement>('button[data-cite-format="bibtex"]')?.click();
    });
    expect(citePanel?.querySelector('[data-testid="cite-work-output"]')?.textContent).toContain("@misc{");

    await act(async () => {
      citePanel?.querySelector<HTMLButtonElement>('[data-testid="cite-work-copy-btn"]')?.click();
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("url = {"));
  });

  it("4. PublicReader displays ?v=2 snapshot banner, Floating TOC, Local Mini-Graph neighbor click & 1-Click Cite", async () => {
    const noteMain = {
      id: "n-foundations",
      vault_id: "v-epi",
      title: "Foundations",
      slug: "foundations",
      content: "# Axiom One\n\nPrimary body.\n\n## Empirical Method\n\nDetails.",
      frontmatter: { tags: ["epistemology"] },
      status: "published" as const,
      author_id: "u-aria",
      created_at: "2026-11-23T00:00:00Z",
      updated_at: "2026-11-23T00:00:00Z",
      published_at: "2026-11-23T00:00:00Z",
      version: 1,
    };
    const noteNeighbor = {
      id: "n-methods",
      vault_id: "v-epi",
      title: "Validation Methods",
      slug: "validation-methods",
      content: "# Protocol\n\nNeighbor note body.",
      frontmatter: { tags: [] },
      status: "published" as const,
      author_id: "u-aria",
      created_at: "2026-11-23T00:00:00Z",
      updated_at: "2026-11-23T00:00:00Z",
      published_at: "2026-11-23T00:00:00Z",
      version: 1,
    };

    vi.spyOn(PublicReaderService, "resolvePublicRoute").mockImplementation(
      async (_u, _v, slugParam) => ({
        status: "success",
        vault: {
          id: "v-epi",
          ownerId: "u-aria",
          name: "Epistemology Atlas",
          slug: "epistemology-atlas",
          description: "Atlas desc",
          visibility: "public_listed",
          defaultLicense: "CC BY-SA 4.0",
          owner: {
            userId: "u-aria",
            username: "aria",
            fullName: "Aria Senja",
            avatarUrl: null,
          },
        },
        notes: [noteMain, noteNeighbor],
        activeNote: slugParam === "validation-methods" ? noteNeighbor : noteMain,
        graph: {
          nodes: [
            { id: "n-foundations", name: "Foundations", content: "", type: "file", parentId: null, depth: 0, tags: [] },
            { id: "n-methods", name: "Validation Methods", content: "", type: "file", parentId: null, depth: 0, tags: [] },
          ],
          links: [{ source: "n-foundations", target: "n-methods", type: "semantic" }],
        },
      }),
    );

    const snapshotRow: PublishedWorkRow = {
      id: "pw-v2",
      created_at: "2026-11-23T00:00:00Z",
      author_id: "u-aria",
      vault_id: "v-epi",
      root_note_id: "n-foundations",
      slug: "foundations",
      title: "Foundations (v2 Snapshot)",
      excerpt: "Pinned v2",
      public_format: "atlas",
      topic: "epistemology",
      visibility: "public_listed",
      license: "CC BY-SA 4.0",
      allow_citation: true,
      allow_fork: true,
      version_number: 2,
      content_sha256: "abc123def456999",
      curriculum_source_work_id: null,
      snapshot_payload: {
        markdown: "# Axiom One Snapshot\n\nFrozen v2 text.\n\n## Empirical Method\n\nFrozen method.",
      },
      published_at: "2026-11-23T00:00:00Z",
      updated_at: "2026-11-23T00:00:00Z",
    };
    vi.spyOn(SocialWorksService, "getPublishedWorkVersion").mockImplementation(async (opts) =>
      opts.versionNumber === 2 ? snapshotRow : null,
    );

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/@aria/epistemology-atlas/foundations?v=2"]}>
          <Routes>
            <Route path="/:username/:vaultSlug/:noteSlug" element={<PublicReader />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick(40);
    });

    const banner = container.querySelector('[data-testid="public-reader-version-banner"]');
    expect(banner?.textContent).toContain("v2");
    expect(container.textContent).toContain("Foundations (v2 Snapshot)");

    const toc = container.querySelector('[data-testid="public-reader-toc"]');
    expect(toc?.textContent).toContain("Axiom One Snapshot");
    expect(toc?.textContent).toContain("Empirical Method");

    const miniGraph = container.querySelector('[data-testid="public-reader-mini-graph"]');
    const neighborBtn = miniGraph?.querySelector<HTMLButtonElement>('[data-mini-graph-node-id="n-methods"]');
    expect(neighborBtn?.textContent).toContain("Validation Methods");

    const citePanel = container.querySelector('[data-testid="cite-work-panel"]');
    expect(citePanel?.textContent).toContain("Pinned v2");
    expect(container.textContent).toContain("abc123def456");

    await act(async () => {
      neighborBtn?.click();
      await tick(20);
    });
    expect(container.textContent).toContain("Neighbor note body.");
  });

  it("5. ScholarProfileView shows academic fields, split Cited By/References, & Owner-only My Learning + Mentor badge", async () => {
    AUTH_MOCK.state.user = { id: "u-owner", email: "aria@sidra.app" };
    AUTH_MOCK.state.profile = {
      id: "p-owner",
      user_id: "u-owner",
      username: "aria",
      email: "aria@sidra.app",
      display_name: "Aria Senja",
      bio: "Systems Epistemologist",
      headline: "Principal Epistemic Architect",
      affiliation: "Open Knowledge Lab",
      orcid_id: "0000-0002-1825-0097",
      is_public: true,
      avatar_url: null,
      account_status: "approved",
      preferences: {},
      email_verified: true,
      created_at: "2026-11-23T00:00:00Z",
      updated_at: "2026-11-23T00:00:00Z",
    };

    vi.spyOn(CommunityDiscoveryService, "loadScholarProfileData").mockResolvedValue({
      scholar: {
        userId: "u-owner",
        handle: "@aria",
        normalizedHandle: "aria",
        name: "Aria Senja",
        initials: "AS",
        title: "Principal Epistemic Architect",
        headline: "Principal Epistemic Architect",
        affiliation: "Open Knowledge Lab",
        orcid: "0000-0002-1825-0097",
        isMentor: true,
        bio: "Systems Epistemologist",
        verifiedScholar: true,
        avatarUrl: null,
        stats: {
          citations: 2,
          publishedWorks: 1,
          publicVaults: 1,
          followersCount: 14,
          lmsMastery: 80,
        },
      },
      publicVaults: [],
      sharedVaults: [],
      privateLocalVaults: [],
      works: [],
      academyNodes: [],
      academyStatuses: {},
      constellationGraph: { nodes: [], links: [] },
      constellationNotes: [],
      citations: [
        {
          id: "in-1",
          direction: "incoming",
          relationType: "supports",
          contextExcerpt: "Independent replication confirmed.",
          targetWorkTitle: "Foundations Atlas",
          sourceHandle: "@budi",
          targetWikilink: "[[@aria/epistemology/foundations]]",
          vaultSlug: "epistemology",
          noteTitle: "Foundations",
          license: "CC BY-SA 4.0",
        },
        {
          id: "out-1",
          direction: "outgoing",
          relationType: "extends",
          sourceHandle: "@aria",
          targetWikilink: "[[@budi/logic/proofs]]",
          vaultSlug: "epistemology",
          noteTitle: "Synthesis Note",
          license: "CC BY-SA 4.0",
        },
      ],
      portfolioItems: [],
      enrollments: [
        {
          id: "enr-1",
          user_id: "u-owner",
          course_work_id: "course-work-101",
          slot_status: "active",
          enrolled_at: "2026-11-20T00:00:00Z",
          last_active_at: "2026-11-23T00:00:00Z",
          updated_at: "2026-11-23T00:00:00Z",
        },
      ],
      learnerProgress: [
        {
          id: "lp-1",
          user_id: "u-owner",
          course_work_id: "course-work-101",
          unit_slug: "module-1-synthesis",
          mastery_tier: "applied",
          artifact_work_id: "work-synth-1",
          verification_source: "instructor_verified",
          verified_by: "u-instructor",
          created_at: "2026-11-23T00:00:00Z",
          last_reinforced_at: "2026-11-23T00:00:00Z",
          updated_at: "2026-11-23T00:00:00Z",
        },
      ],
      mentorStatus: {
        isMentor: true,
        coursesTaughtCount: 1,
        incomingCitationsCount: 2,
        downstreamForksCount: 1,
      },
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/@aria"]}>
          <Routes>
            <Route path="/:username" element={<PublicReader />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick(40);
    });

    expect(container.textContent).toContain("Open Knowledge Lab");
    expect(container.textContent).toContain("Principal Epistemic Architect");
    const orcidLink = container.querySelector<HTMLAnchorElement>('a[href="https://orcid.org/0000-0002-1825-0097"]');
    expect(orcidLink).not.toBeNull();
    expect(container.querySelector('[data-testid="scholar-header-mentor-badge"]')).not.toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-profile-tab="courses"]')?.click();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-knowledge-subview="citations"]')?.click();
    });
    const citedBy = container.querySelector('[data-testid="scholar-cited-by-section"]');
    const refs = container.querySelector('[data-testid="scholar-references-section"]');
    expect(citedBy?.textContent).toContain("Foundations Atlas");
    expect(citedBy?.textContent).toContain("Independent replication confirmed.");
    expect(refs?.textContent).toContain("[[@budi/logic/proofs]]");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-profile-owner-tab="my_learning"]')?.click();
    });
    const myLearning = container.querySelector('[data-testid="owner-my-learning-panel"]');
    expect(myLearning?.textContent).toContain("course-work-101");
    expect(myLearning?.textContent).toContain("work-synth-1");
    expect(myLearning?.textContent).toContain("Instructor Verified");
    expect(myLearning?.querySelector('[data-testid="mentor-derived-badge"]')).not.toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-action="toggle-visitor-preview"]')?.click();
    });
    expect(container.querySelector('[data-testid="owner-my-learning-panel"]')).toBeNull();
  });

  it("6. ShareModal publishes immutable ?v=1 snapshot using site-config normalized topic & zero Presentation Lens text", async () => {
    AUTH_MOCK.state.user = { id: "u-owner", email: "owner@sidra.app" };
    AUTH_MOCK.state.profile = {
      id: "p-owner",
      user_id: "u-owner",
      username: "jankiwe",
      email: "owner@sidra.app",
      display_name: "Jankiwe Owner",
      bio: "",
      is_public: true,
      avatar_url: null,
      account_status: "approved",
      preferences: {},
      email_verified: true,
      created_at: "2026-11-23T00:00:00Z",
      updated_at: "2026-11-23T00:00:00Z",
    };

    const noteNode: Node = {
      id: "note-snap-1",
      name: "Distributed Proofs",
      type: "file",
      parentId: null,
      depth: 0,
      content: "---\ntopic: topic:Distributed Systems\n---\n# Distributed Proofs\n\nConsensus notes.",
      tags: [],
    };

    useVaultStore.setState({ currentVaultId: "11111111-1111-1111-1111-111111111111" });
    useNodeStore.setState({ nodes: [noteNode], selectedNode: noteNode });
    useSidraConfigStore.getState().patchPublishing({ default_lens: "atlas", visibility: "public_listed" });

    vi.spyOn(SocialWorksService, "listPublishedWorks").mockResolvedValue([]);
    const publishSpy = vi.spyOn(SocialWorksService, "publishWorkSnapshot").mockResolvedValue({
      work: {
        id: "pw-1",
        author_id: "u-owner",
        vault_id: "11111111-1111-1111-1111-111111111111",
        root_note_id: "note-snap-1",
        slug: "distributed-proofs",
        title: "Distributed Proofs",
        excerpt: "Consensus notes.",
        created_at: "2026-11-23T00:00:00Z",
        public_format: "atlas",
        topic: "distributed-systems",
        visibility: "public_listed",
        license: "CC BY-SA 4.0",
        allow_citation: true,
        allow_fork: true,
        version_number: 1,
        content_sha256: "998877665544332211",
        curriculum_source_work_id: null,
        snapshot_payload: { markdown: noteNode.content },
        published_at: "2026-11-23T00:00:00Z",
        updated_at: "2026-11-23T00:00:00Z",
      },
    });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <ShareModal />
        </MemoryRouter>,
      );
      useUIStore.getState().openShareDrawer({ tab: "publish", scope: "node" });
      await tick(20);
    });

    const modal = document.body.querySelector('[data-testid="share-modal"]');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).not.toMatch(/Presentation Lens|Lensa publikasi/i);

    const publishBtn = modal!.querySelector<HTMLButtonElement>('[data-testid="publish-snapshot-btn"]')!;
    await act(async () => {
      publishBtn.click();
      await tick(30);
    });

    expect(publishSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        authorId: "u-owner",
        slug: "distributed-proofs",
        publicFormat: "atlas",
        topic: "distributed-systems",
      }),
    );
    expect(modal?.textContent).toContain("v1");
  });
});
