import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareModal } from "@/domains/collaboration/components/ShareModal";
import { ExploreQuickPeekDrawer } from "@/domains/community/components/ExploreQuickPeekDrawer";
import { PublicReaderAsideRail } from "@/domains/community/components/PublicReaderAsideRail";
import { CommunityDiscoveryService } from "@/domains/community/shared/api/CommunityDiscoveryService";
import { SocialWorksService } from "@/domains/community/shared/api/SocialWorksService";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import {
  sanitizeSparkExcerpt,
  summarizeWorkSparks,
} from "@/domains/community/shared/utils/contextualSparksUtils";
import type { CommunityArtifactItem } from "@/domains/community/shared/utils/communityCatalogData";
import {
  extractStruggleLog,
  resolveCurriculumLineage,
} from "@/domains/community/shared/utils/proofOfWorkUtils";
import {
  buildSkillConstellationData,
  computeNodeVitality,
} from "@/domains/community/shared/utils/skillConstellationEngine";
import { buildDefaultVaultManifestV4 } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useNodeStore, useUIStore, useVaultStore, type Node } from "@/global/stores";
import { PublicReader } from "@/pages/PublicReader";

const { AUTH_MOCK, CAPTURED_CONSTELLATION_GRAPH } = vi.hoisted(() => ({
  AUTH_MOCK: {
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
  },
  CAPTURED_CONSTELLATION_GRAPH: {
    graphData: null as {
      nodes: Array<{ id: string; val?: number; styleOverride?: { fillColor?: string } }>;
      links: Array<{ source: string | { id: string }; target: string | { id: string }; type?: string }>;
    } | null,
  },
}));

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => AUTH_MOCK.state,
}));

vi.mock("@/domains/graph/components/GraphCanvas", async () => {
  const React = await import("react");
  return {
    GraphCanvas: React.forwardRef(
      (
        props: {
          graphData?: typeof CAPTURED_CONSTELLATION_GRAPH.graphData;
        },
        _ref,
      ) => {
        CAPTURED_CONSTELLATION_GRAPH.graphData = props.graphData ?? null;
        return (
          <div
            data-testid="mock-constellation-canvas"
            data-node-count={String(props.graphData?.nodes.length ?? 0)}
            data-link-count={String(props.graphData?.links.length ?? 0)}
          />
        );
      },
    ),
  };
});

const tick = (ms = 30) => new Promise<void>((r) => setTimeout(r, ms));

function setInputValue(input: HTMLInputElement, value: string) {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  desc?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function makeCourseWork(id = "course-101"): CommunityArtifactItem {
  return {
    id,
    publishedWorkId: id,
    versionNumber: 2,
    contentSha256: "abc123",
    vaultId: "v-course",
    leadNoteSlug: "systems-thinking-101",
    title: "Systems Thinking Curriculum",
    excerpt: "Core curriculum",
    authorName: "Dr. Aria",
    authorHandle: "@aria",
    verifiedScholar: true,
    format: "course",
    lens: "course",
    workspaceMode: "study",
    presetOrigin: "community_preset",
    topic: "systems",
    visibility: "public_listed",
    vaultSlug: "systems-thinking",
    vaultTitle: "Systems Thinking",
    nodesCount: 8,
    citationsCount: 4,
    sparksCount: 2,
    workSource: "vault",
    updatedAt: "Hari ini",
    epistemicStatus: "evergreen",
    license: "CC BY-SA 4.0",
    svgKind: "skill-tree",
    slideSummaries: ["Curriculum blueprint"],
    markdownPreview: "# Systems Thinking",
    yamlFrontmatter: { public_format: "course" },
    sidraConfig: buildDefaultVaultManifestV4({
      vaultId: "v-course",
      name: "Systems Thinking",
      primaryMode: "study",
    }),
  };
}

describe("Fase 4C: Contextual Sparks, Proof-of-Work Lineage + Struggle Log, & Skill Constellation", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof globalThis.ResizeObserver === "undefined") {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    AUTH_MOCK.state.user = null;
    AUTH_MOCK.state.profile = null;
    CAPTURED_CONSTELLATION_GRAPH.graphData = null;
    useCommunityStore.getState().resetCommunityStore();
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

  it("1. contextualSparksUtils deduplicates DB+local sparks, aggregates 4 intents, and bans 'Lens'", () => {
    const rawExcerpt = "   Great diagram   linking feedback loops to evidence gates!  ";
    expect(sanitizeSparkExcerpt(rawExcerpt)).toBe(
      "Great diagram linking feedback loops to evidence gates!",
    );
    expect(sanitizeSparkExcerpt("a".repeat(300))?.length).toBe(240);

    const summary = summarizeWorkSparks(
      [
        {
          id: "sp-1",
          work_id: "pw-1",
          user_id: "u-viewer",
          spark_intent: "novel_connection",
          target_note_slug: "loops",
          note_excerpt: "Connects with Meadows Ch 2.",
          created_at: "2026-11-23T01:00:00Z",
        },
        {
          id: "sp-2",
          work_id: "pw-1",
          user_id: "u-other",
          spark_intent: "clear_explanation",
          target_note_slug: null,
          note_excerpt: "Super clear analogy.",
          created_at: "2026-11-23T02:00:00Z",
        },
      ],
      "u-viewer",
      [
        {
          intent: "novel_connection",
          noteExcerpt: "Local duplicate should not double count",
          createdAt: "2026-11-23T03:00:00Z",
        },
        {
          intent: "resource_tip",
          noteExcerpt: "Try the primary dataset repo.",
          createdAt: "2026-11-23T04:00:00Z",
        },
      ],
    );

    expect(summary.totalCount).toBe(3);
    expect(summary.countsByIntent).toEqual({
      clear_explanation: 1,
      novel_connection: 1,
      alternative_perspective: 0,
      resource_tip: 1,
    });
    expect(summary.viewerIntents).toEqual(["novel_connection", "resource_tip"]);
    expect(summary.recentExcerpts[0].noteExcerpt).toBe("Try the primary dataset repo.");
    expect(JSON.stringify(summary)).not.toMatch(/lens/i);
  });

  it("2. proofOfWorkUtils extracts Struggle Log sections/YAML accurately and resolves Curriculum Lineage", () => {
    const markdown = [
      "# Feedback Loop Audit",
      "## Synthesis",
      "Core argument here.",
      "## Struggle Log",
      "- Confused feedback polarity in second-order delays -> Verified sign chart against simulation",
      "- Missing primary benchmark for closed systems",
      "## References",
      "- [[@aria/systems-thinking/systems-thinking-101]]",
    ].join("\n");

    const log = extractStruggleLog(markdown);
    expect(log).toEqual([
      {
        heading: "Struggle Log",
        obstacle: "Confused feedback polarity in second-order delays",
        resolution: "Verified sign chart against simulation",
        source: "section",
      },
      {
        heading: "Struggle Log",
        obstacle: "Missing primary benchmark for closed systems",
        resolution: undefined,
        source: "section",
      },
    ]);
    expect(extractStruggleLog("# Plain Note\nNo struggle section here.")).toEqual([]);

    const course = makeCourseWork("course-101");
    const derivedWork = {
      ...course,
      id: "work-synth",
      publishedWorkId: "pw-synth",
      title: "Second-Order Feedback Critique",
      curriculumSourceWorkId: "course-101",
    };
    const catalogMap = new Map([[course.publishedWorkId!, course]]);
    const lineage = resolveCurriculumLineage(derivedWork, catalogMap);
    expect(lineage).toEqual({
      sourceWorkId: "course-101",
      sourceTitle: "Systems Thinking Curriculum",
      sourceHandle: "@aria",
      sourceUrl: "/aria/systems-thinking/systems-thinking-101?v=2",
    });

    const unlinked = resolveCurriculumLineage(
      { ...derivedWork, curriculumSourceWorkId: null },
      catalogMap,
    );
    expect(unlinked).toBeNull();
  });

  it("3. skillConstellationEngine computes monotonic Vitality decay, Mastery sizes & non-destructive Graph projection", () => {
    const now = new Date("2026-11-23T00:00:00Z");
    const recent = computeNodeVitality({
      masteryTier: "applied",
      lastReinforcedAt: "2026-11-20T00:00:00Z",
      now,
      incomingCitationsCount: 2,
    });
    const warm = computeNodeVitality({
      masteryTier: "synthesized",
      lastReinforcedAt: "2026-10-30T00:00:00Z",
      now,
    });
    const cold = computeNodeVitality({
      masteryTier: "explored",
      lastReinforcedAt: "2026-06-01T00:00:00Z",
      now,
    });

    expect(recent.band).toBe("vibrant");
    expect(warm.band).toBe("warm");
    expect(cold.band).toBe("cold");
    expect(recent.score).toBeGreaterThan(warm.score);
    expect(warm.score).toBeGreaterThan(cold.score);
    expect(recent.halfLifeDays).toBeGreaterThan(60);

    const noteApplied = {
      id: "n-applied",
      vault_id: "v1",
      title: "Applied Synthesis",
      slug: "applied-synthesis",
      content: "# Unmodified Markdown",
      frontmatter: { epistemic_status: "evergreen", tags: ["systems"] },
      status: "published" as const,
      author_id: "u-budi",
      created_at: "2026-11-21T00:00:00Z",
      updated_at: "2026-11-21T00:00:00Z",
      published_at: "2026-11-21T00:00:00Z",
      version: 1,
    };
    const noteExplored = {
      id: "n-explored",
      vault_id: "v1",
      title: "Seedling Question",
      slug: "seedling-question",
      content: "# Seed",
      frontmatter: { epistemic_status: "seedling", tags: [] },
      status: "published" as const,
      author_id: "u-budi",
      created_at: "2026-07-01T00:00:00Z",
      updated_at: "2026-07-01T00:00:00Z",
      published_at: "2026-07-01T00:00:00Z",
      version: 1,
    };

    const result = buildSkillConstellationData({
      constellationGraph: {
        nodes: [
          {
            id: "n-applied",
            name: "Applied Synthesis",
            content: noteApplied.content,
            type: "file",
            parentId: null,
            depth: 0,
            tags: ["systems"],
          },
          {
            id: "n-explored",
            name: "Seedling Question",
            content: noteExplored.content,
            type: "file",
            parentId: null,
            depth: 0,
            tags: [],
          },
        ],
        links: [],
      },
      constellationNotes: [noteApplied, noteExplored],
      works: [],
      citations: [
        {
          id: "cit-sem-1",
          direction: "outgoing",
          relationType: "extends",
          sourceWorkTitle: "Applied Synthesis",
          targetWorkTitle: "Seedling Question",
          sourceHandle: "@budi",
          targetWikilink: "[[@budi/v1/seedling-question]]",
          vaultSlug: "v1",
          noteTitle: "Applied Synthesis",
          license: "CC BY-SA 4.0",
        },
      ],
      learnerProgress: [
        {
          id: "lp-1",
          user_id: "u-budi",
          course_work_id: "course-101",
          unit_slug: "applied-synthesis",
          mastery_tier: "applied",
          artifact_work_id: "pw-synth",
          verification_source: "instructor_verified",
          verified_by: "u-aria",
          created_at: "2026-11-22T00:00:00Z",
          last_reinforced_at: "2026-11-22T00:00:00Z",
          updated_at: "2026-11-22T00:00:00Z",
        },
      ],
      now,
    });

    expect(result.nodeMetrics["n-applied"].masteryTier).toBe("applied");
    expect(result.nodeMetrics["n-explored"].masteryTier).toBe("explored");
    expect(result.nodeMetrics["n-applied"].nodeSize).toBeGreaterThan(
      result.nodeMetrics["n-explored"].nodeSize,
    );
    expect(result.graph.nodes[0].styleOverride?.fillColor).toBe(
      result.nodeMetrics["n-applied"].fillColor,
    );
    expect(result.graph.links.some((l) => l.type === "semantic")).toBe(true);
    expect(noteApplied.content).toBe("# Unmodified Markdown");
  });

  it("4. ContextualSparksPanel persists toggle on/off (anti-spam UNIQUE) inside QuickPeek and PublicReaderAsideRail", async () => {
    AUTH_MOCK.state.user = { id: "u-budi", email: "budi@sidra.app" };
    const work = {
      ...makeCourseWork("pw-epistemic"),
      title: "Honest Epistemology",
    };

    const listSpy = vi.spyOn(SocialWorksService, "listWorkSparks").mockResolvedValue([]);
    const upsertSpy = vi.spyOn(SocialWorksService, "upsertWorkSpark").mockResolvedValue({
      spark: {
        id: "sp-new",
        work_id: "pw-epistemic",
        user_id: "u-budi",
        spark_intent: "novel_connection",
        target_note_slug: work.leadNoteSlug ?? null,
        note_excerpt: "Links cleanly to evidence gates.",
        created_at: "2026-11-23T08:00:00Z",
      },
    });
    const removeSpy = vi.spyOn(SocialWorksService, "removeWorkSpark").mockResolvedValue({
      removed: true,
    });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <ExploreQuickPeekDrawer
            artifact={work}
            allWorks={[work]}
            isFollowing={false}
            onClose={() => {}}
            onForkWithPreset={() => {}}
            onToggleFollow={() => {}}
          />
        </MemoryRouter>,
      );
      await tick(25);
    });

    const panel = document.body.querySelector('[data-testid="contextual-sparks-panel"]');
    expect(panel).not.toBeNull();
    expect(panel?.textContent).not.toMatch(/\blens\b/i);
    expect(listSpy).toHaveBeenCalledWith(["pw-epistemic"]);

    const excerptInput = panel!.querySelector<HTMLInputElement>('[data-testid="spark-excerpt-input"]')!;
    const novelBtn = panel!.querySelector<HTMLButtonElement>('[data-spark-intent="novel_connection"]')!;

    listSpy.mockResolvedValueOnce([
      {
        id: "sp-new",
        work_id: "pw-epistemic",
        user_id: "u-budi",
        spark_intent: "novel_connection",
        target_note_slug: work.leadNoteSlug ?? null,
        note_excerpt: "Links cleanly to evidence gates.",
        created_at: "2026-11-23T08:00:00Z",
      },
    ]);

    await act(async () => {
      setInputValue(excerptInput, "Links cleanly to evidence gates.");
      novelBtn.click();
      await tick(30);
    });

    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u-budi",
        workId: "pw-epistemic",
        sparkIntent: "novel_connection",
        noteExcerpt: "Links cleanly to evidence gates.",
      }),
    );
    expect(panel?.textContent).toContain("Links cleanly to evidence gates.");

    // Second click on same intent removes instead of duplicating
    await act(async () => {
      panel!.querySelector<HTMLButtonElement>('[data-spark-intent="novel_connection"]')!.click();
      await tick(30);
    });
    expect(removeSpy).toHaveBeenCalledWith("u-budi", "pw-epistemic", "novel_connection");

    // Verify PublicReaderAsideRail also mounts ContextualSparksPanel wired to publishedWorkId
    await act(async () => {
      root.render(
        <MemoryRouter>
          <PublicReaderAsideRail
            vaultInfo={{
              id: "v-1",
              ownerId: "u-aria",
              name: "Atlas",
              slug: "atlas",
              description: null,
              defaultLicense: "CC BY-SA 4.0",
              owner: { userId: "u-aria", username: "aria", fullName: "Aria", avatarUrl: null },
            }}
            activeNote={{
              id: "note-1",
              vault_id: "v-1",
              title: "Honest Epistemology",
              slug: "honest-epistemology",
              content: "# Heading One",
              frontmatter: {},
              status: "published",
              author_id: "u-aria",
              created_at: "2026-11-23T00:00:00Z",
              updated_at: "2026-11-23T00:00:00Z",
              published_at: "2026-11-23T00:00:00Z",
              version: 1,
            }}
            publishedNotes={[]}
            tocItems={[{ id: "heading-one", level: 1, text: "Heading One" }]}
            localGraph={{ centerNode: null, neighbors: [], subgraph: { nodes: [], links: [] } }}
            requestedVersion={1}
            publishedWorkId="pw-epistemic"
            onSelectNote={() => {}}
            onOpenFullGraph={() => {}}
          />
        </MemoryRouter>,
      );
      await tick(20);
    });
    expect(container.querySelector('[data-testid="contextual-sparks-panel"]')).not.toBeNull();
  });

  it("5. ScholarProfileView displays Works Curriculum Lineage, Struggle Log & real Skill Constellation with Vitality filter", async () => {
    const originCourse = makeCourseWork("course-origin-1");
    const derivedSynthesis: CommunityArtifactItem = {
      ...originCourse,
      id: "work-synth-4c",
      publishedWorkId: "pw-synth-4c",
      title: "Applied Epistemology Report",
      curriculumSourceWorkId: "course-origin-1",
      curriculumSourceTitle: "Systems Thinking Curriculum",
      curriculumSourceHandle: "@aria",
      curriculumSourceUrl: "/aria/systems-thinking/systems-thinking-101?v=2",
      markdownPreview: [
        "# Applied Epistemology Report",
        "## Struggle Log",
        "- Needed sharper empirical counterexamples -> Added replication table",
      ].join("\n"),
      struggleLog: [
        {
          heading: "Struggle Log",
          obstacle: "Needed sharper empirical counterexamples",
          resolution: "Added replication table",
          source: "section",
        },
      ],
    };

    const constellationNote = {
      id: "node-synth",
      vault_id: "v1",
      title: "Applied Epistemology Report",
      slug: "applied-epistemology-report",
      content: derivedSynthesis.markdownPreview,
      frontmatter: { epistemic_status: "evergreen", tags: ["epistemology"] },
      status: "published" as const,
      author_id: "u-budi",
      created_at: "2026-11-23T00:00:00Z",
      updated_at: new Date().toISOString(),
      published_at: new Date().toISOString(),
      version: 1,
    };

    vi.spyOn(SocialWorksService, "listWorkSparks").mockResolvedValue([]);
    vi.spyOn(CommunityDiscoveryService, "loadScholarProfileData").mockResolvedValue({
      scholar: {
        userId: "u-budi",
        handle: "@budi",
        normalizedHandle: "budi",
        name: "Budi Pratama",
        initials: "BP",
        title: "Research Scholar",
        affiliation: "Open Lab",
        orcid: null,
        bio: "Independent learner",
        verifiedScholar: true,
        avatarUrl: null,
        stats: {
          citations: 1,
          publishedWorks: 1,
          publicVaults: 1,
          followersCount: 5,
          lmsMastery: null,
        },
      },
      publicVaults: [],
      sharedVaults: [],
      privateLocalVaults: [],
      works: [derivedSynthesis],
      academyNodes: [],
      academyStatuses: {},
      constellationGraph: {
        nodes: [
          {
            id: "node-synth",
            name: "Applied Epistemology Report",
            content: derivedSynthesis.markdownPreview,
            type: "file",
            parentId: null,
            depth: 0,
            tags: ["epistemology"],
          },
          {
            id: "node-seed",
            name: "Early Draft",
            content: "# Early Draft",
            type: "file",
            parentId: null,
            depth: 0,
            tags: [],
          },
        ],
        links: [{ source: "node-synth", target: "node-seed", type: "semantic" }],
      },
      constellationNotes: [
        constellationNote,
        {
          id: "node-seed",
          vault_id: "v1",
          title: "Early Draft",
          slug: "early-draft",
          content: "# Early Draft",
          frontmatter: { epistemic_status: "seedling", tags: [] },
          status: "published" as const,
          author_id: "u-budi",
          created_at: "2026-03-01T00:00:00Z",
          updated_at: "2026-03-01T00:00:00Z",
          published_at: "2026-03-01T00:00:00Z",
          version: 1,
        },
      ],
      citations: [],
      portfolioItems: [],
      learnerProgress: [
        {
          id: "lp-applied",
          user_id: "u-budi",
          course_work_id: "course-origin-1",
          unit_slug: "applied-epistemology-report",
          mastery_tier: "applied",
          artifact_work_id: "pw-synth-4c",
          verification_source: "self_directed_artifact",
          verified_by: null,
          created_at: new Date().toISOString(),
          last_reinforced_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/@budi"]}>
          <Routes>
            <Route path="/:username" element={<PublicReader />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick(40);
    });

    const workCard = container.querySelector<HTMLButtonElement>('[data-scholar-work-id="work-synth-4c"]');
    expect(workCard?.querySelector('[data-testid="work-curriculum-lineage"]')?.textContent).toContain(
      "Systems Thinking Curriculum",
    );
    expect(workCard?.querySelector('[data-testid="work-struggle-log-badge"]')?.textContent).toContain("1");

    await act(async () => {
      workCard?.click();
      await tick(25);
    });
    expect(document.body.querySelector('[data-testid="quick-peek-lineage"]')?.textContent).toContain(
      "Systems Thinking Curriculum",
    );
    expect(document.body.querySelector('[data-testid="quick-peek-struggle-log"]')?.textContent).toContain(
      "Added replication table",
    );

    // Close QuickPeek & switch to Network -> Konstelasi Graf
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-profile-tab="courses"]')?.click();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-knowledge-subview="constellation"]')?.click();
    });

    const legend = container.querySelector('[data-testid="skill-constellation-legend"]');
    expect(legend).not.toBeNull();
    expect(legend?.textContent).toContain("Applied (1)");
    expect(legend?.textContent).toContain("Explored (1)");
    expect(CAPTURED_CONSTELLATION_GRAPH.graphData?.nodes.length).toBe(2);

    await act(async () => {
      legend?.querySelector<HTMLButtonElement>('button[data-vitality-filter="vibrant"]')?.click();
    });
    expect(CAPTURED_CONSTELLATION_GRAPH.graphData?.nodes.length).toBe(1);
    expect(CAPTURED_CONSTELLATION_GRAPH.graphData?.nodes[0].id).toBe("node-synth");
    expect(CAPTURED_CONSTELLATION_GRAPH.graphData?.nodes[0].styleOverride?.fillColor).toBe("#10b981");
  });

  it("6. ShareModal forwards curriculumSourceWorkId from frontmatter/site-config when publishing Proof-of-Work snapshot", async () => {
    AUTH_MOCK.state.user = { id: "u-budi", email: "budi@sidra.app" };
    AUTH_MOCK.state.profile = {
      id: "p-budi",
      user_id: "u-budi",
      username: "budi",
      email: "budi@sidra.app",
      display_name: "Budi",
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
      id: "note-proof-1",
      name: "Curriculum Proof Note",
      type: "file",
      parentId: null,
      depth: 0,
      content: "---\ntitle: Curriculum Proof Note\ncurriculum_source_work_id: 33333333-3333-3333-3333-333333333333\n---\n\nSynthesis body.",
      tags: [],
    };

    useVaultStore.setState({ currentVaultId: "22222222-2222-2222-2222-222222222222" });
    useNodeStore.setState({ nodes: [noteNode], selectedNode: noteNode });
    useSidraConfigStore.getState().patchPublishing({ default_lens: "publication", visibility: "public_listed" });

    vi.spyOn(SocialWorksService, "listPublishedWorks").mockResolvedValue([]);
    const publishSpy = vi.spyOn(SocialWorksService, "publishWorkSnapshot").mockResolvedValue({
      work: {
        id: "pw-proof-1",
        author_id: "u-budi",
        vault_id: "22222222-2222-2222-2222-222222222222",
        root_note_id: "note-proof-1",
        slug: "curriculum-proof-note",
        title: "Curriculum Proof Note",
        excerpt: "Synthesis body.",
        created_at: "2026-11-23T00:00:00Z",
        public_format: "publication",
        topic: "systems",
        visibility: "public_listed",
        license: "CC BY-SA 4.0",
        allow_citation: true,
        allow_fork: true,
        version_number: 1,
        content_sha256: "deadbeef00112233",
        curriculum_source_work_id: "33333333-3333-3333-3333-333333333333",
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
    const publishBtn = modal!.querySelector<HTMLButtonElement>('[data-testid="publish-snapshot-btn"]')!;

    await act(async () => {
      publishBtn.click();
      await tick(30);
    });

    expect(publishSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        curriculumSourceWorkId: "33333333-3333-3333-3333-333333333333",
      }),
    );
  });
});
