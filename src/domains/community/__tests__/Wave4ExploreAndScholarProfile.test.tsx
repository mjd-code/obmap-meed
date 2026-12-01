import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useNodeStore, useVaultStore } from "@/global/stores";
import { CommunityDiscoveryService } from "@/domains/community/shared/api/CommunityDiscoveryService";
import {
  filterPublicExploreArtifacts,
  type CommunityArtifactItem,
} from "@/domains/community/shared/utils/communityCatalogData";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { sidraAssetsDB } from "@/domains/vault/shared/api/SidraAssetsDB";
import {
  SIDRA_CONFIG_REL_PATH,
  sidraBundleService,
} from "@/domains/vault/shared/api/SidraBundleService";
import { useAcademyTreeStore } from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import {
  buildBlueprintVaultArtifacts,
  IDEAL_WORKING_VAULT_BLUEPRINTS,
} from "@/domains/vault/shared/utils/idealWorkingVaultsBlueprint";
import { deriveAcademyTreeFromNodes } from "@/domains/workspace/shared/utils/academyVaultParser";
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
      is_public: boolean;
      avatar_url: string | null;
      account_status: string;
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

const tick = (ms = 20) => new Promise<void>((r) => setTimeout(r, ms));

function buildMockArtifactsFromBlueprints(ownerHandle = "@jankiwe"): CommunityArtifactItem[] {
  return IDEAL_WORKING_VAULT_BLUEPRINTS.map((bp) => {
    const built = buildBlueprintVaultArtifacts(bp, ownerHandle, `cloud-${bp.key}`);
    const leadFile = built.nodes.find((n) => n.type === "file")!;
    return {
      id: `cloud-${bp.key}`,
      vaultId: `cloud-${bp.key}`,
      leadNoteSlug: bp.key,
      title: bp.name,
      excerpt: bp.description,
      authorName: "Jankiwe Founding Account",
      authorHandle: ownerHandle,
      verifiedScholar: true,
      format: bp.lens === "template" ? "template" : bp.lens === "course" ? "course" : "mindmap",
      lens: bp.lens,
      workspaceMode: bp.primaryMode,
      presetOrigin: bp.presetOrigin,
      topic: bp.topic,
      visibility: "public_listed",
      vaultSlug: bp.key,
      vaultTitle: bp.name,
      nodesCount: built.nodes.length,
      citationsCount: 4,
      forksCount: null,
      sparksCount: null,
      outgoingLinksCount: 2,
      workSource: "vault",
      updatedAt: "Hari ini",
      epistemicStatus: "evergreen",
      license: "CC BY-SA 4.0",
      svgKind: bp.defaultSolver === "fishbone" ? "fishbone" : bp.defaultSolver === "skill-tree" ? "skill-tree" : "mindmap",
      slideSummaries: [bp.description],
      markdownPreview: leadFile.content,
      yamlFrontmatter: { template: bp.defaultTemplate },
      sidraConfig: built.config,
    };
  });
}

function setVisitorAuth() {
  AUTH_MOCK.state.user = null;
  AUTH_MOCK.state.session = null;
  AUTH_MOCK.state.profile = null;
}

function setOwnerAuth(username: string, displayName: string) {
  AUTH_MOCK.state.user = { id: "u-owner", email: `${username}@sidra.app` };
  AUTH_MOCK.state.session = { access_token: "token-owner" };
  AUTH_MOCK.state.profile = {
    id: "prof-owner",
    user_id: "u-owner",
    username,
    email: `${username}@sidra.app`,
    display_name: displayName,
    bio: "Akun Pendiri Sidra",
    is_public: true,
    avatar_url: null,
    account_status: "approved",
    preferences: {},
    email_verified: true,
    created_at: "",
    updated_at: "",
  };
}

describe("Stage 02 Wave 4: Dynamic Explore Directory (/explore) & Canonical Scholar Profile (/:username)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof globalThis.ResizeObserver === "undefined") {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(async () => {
    localStorage.clear();
    await sidraAssetsDB.clearAll();
    setVisitorAuth();
    useCommunityStore.getState().resetCommunityStore();
    useSidraConfigStore.getState().resetStore();
    useUserPreferencesStore.getState().resetPreferences();
    unifiedConfigEngine.resetForTesting();
    useNodeStore.getState().reset();
    useVaultStore.setState({ currentVaultId: null, saveStatus: "idle" });
    useAcademyTreeStore.getState().resetAcademyTree();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("AC-2 (explore.md): exposes strictly public_listed resources in /explore index", () => {
    const sampleArtifacts = buildMockArtifactsFromBlueprints("@jankiwe");
    const base = sampleArtifacts[0];
    const mixed = [
      base,
      { ...base, id: "unlisted-1", visibility: "public_unlisted" as const },
      { ...base, id: "shared-1", visibility: "shared" as const },
      { ...base, id: "private-1", visibility: "private" as const },
    ];
    const visible = filterPublicExploreArtifacts(mixed, {
      subTab: "discover",
      followingHandles: [],
      lens: "all",
      topic: "Semua Topik",
      query: "",
    });
    expect(visible.map((v) => v.id)).toEqual([base.id]);
  });

  it("AC-3 (explore.md): filters live /explore lenses, inspects Quick Peek Schema v4, and forks to a new Vault without mutating Scope A or previous vault", async () => {
    await unifiedConfigEngine.hydrateVault("vault-user-origin", "Origin Vault");
    useVaultStore.setState({ currentVaultId: "vault-user-origin" });
    const prevManifest = structuredClone(unifiedConfigEngine.getActiveManifest());

    useUserPreferencesStore.getState().updateAppearance((a) => {
      a.theme = "nord-scholar";
      a.fonts.slots.prose = "OpenDyslexic";
    });
    useUserPreferencesStore.getState().setLocale("id");
    useUserPreferencesStore.getState().setHotkey("editor:bold", "Mod-Shift-B");

    const sampleArtifacts = buildMockArtifactsFromBlueprints("@jankiwe");
    vi.spyOn(CommunityDiscoveryService, "listPublicExploreArtifacts").mockResolvedValue(sampleArtifacts);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/explore"]}>
          <Routes>
            <Route path="/explore" element={<PublicReader mode="explore" />} />
            <Route path="/editor" element={<div data-testid="app-workspace-landing">WORKSPACE_EDITOR_LANDING</div>} />
            <Route path="/:username" element={<PublicReader />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick();
    });

    expect(container.querySelector('[data-testid="explore-directory"]')).not.toBeNull();
    expect(container.querySelector("header")?.textContent).toContain("Explore");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-explore-lens="template"]')?.click();
    });

    const fishboneId = "cloud-sidra-template-fishbone";
    const freeformId = "cloud-sidra-guide-freeform";
    expect(container.querySelector(`[data-artifact-id="${fishboneId}"]`)).not.toBeNull();
    expect(container.querySelector(`[data-artifact-id="${freeformId}"]`)).toBeNull();

    const cardBtn = container.querySelector<HTMLButtonElement>(`[data-artifact-id="${fishboneId}"] button`);
    await act(async () => {
      cardBtn!.click();
    });

    expect(document.body.textContent).toContain("Schema v4 Valid");
    expect(document.body.textContent).toContain("Format: template");
    expect(document.body.textContent).not.toContain("0 Forks");
    expect(document.body.textContent).not.toContain("Lens:");
    expect(document.body.textContent).toContain("fishbone-postmortem");
    expect(document.body.textContent).toContain("[[@jankiwe/sidra-template-fishbone/sidra-template-fishbone]]");

    const forkBtn = document.body.querySelector<HTMLButtonElement>('button[data-action="fork-with-preset"]');
    expect(forkBtn).not.toBeNull();
    await act(async () => {
      forkBtn!.click();
    });
    await unifiedConfigEngine.flush();

    const forkedVaultId = useVaultStore.getState().currentVaultId;
    expect(forkedVaultId).toBeTruthy();
    expect(forkedVaultId).not.toBe("vault-user-origin");
    expect(unifiedConfigEngine.getActiveVaultId()).toBe(forkedVaultId);

    const originRaw = await sidraBundleService.loadTextAsset(
      "vault-user-origin",
      SIDRA_CONFIG_REL_PATH,
    );
    expect(originRaw).toBeTruthy();
    expect(JSON.parse(originRaw!)).toEqual(prevManifest);

    expect(useSidraConfigStore.getState().manifest.meta.schema_version).toBe(4);
    expect(useSidraConfigStore.getState().config.schema.default_template).toBe("fishbone-postmortem");
    expect(useNodeStore.getState().nodes.some((n) => n.name === "Template Playbook — Fishbone Root-Cause Audit")).toBe(true);
    expect(container.querySelector('[data-testid="app-workspace-landing"]')).not.toBeNull();

    const prefs = useUserPreferencesStore.getState().preferences;
    expect(prefs.appearance.theme).toBe("nord-scholar");
    expect(prefs.appearance.fonts.slots.prose).toBe("OpenDyslexic");
    expect(prefs.locale).toBe("id");
    expect(prefs.hotkeys["editor:bold"]).toBe("Mod-Shift-B");
  });

  it("isolates /:username visitor mode from owner-only controls and renders real Academy Tree tab", async () => {
    const academyBp = IDEAL_WORKING_VAULT_BLUEPRINTS.find((b) => b.key === "sidra-academy-curriculum")!;
    const builtAcademy = buildBlueprintVaultArtifacts(academyBp, "@jankiwe", "cloud-academy");
    const parsedAcademy = deriveAcademyTreeFromNodes(builtAcademy.nodes, builtAcademy.config.study_rules);

    vi.spyOn(CommunityDiscoveryService, "loadScholarProfileData").mockResolvedValue({
      scholar: {
        userId: "u-jankiwe",
        handle: "@jankiwe",
        normalizedHandle: "jankiwe",
        name: "Jankiwe",
        initials: "J",
        title: "Cendekiawan Publik Sidra",
        affiliation: null,
        orcid: null,
        bio: "Arsitek pengetahuan",
        verifiedScholar: true,
        avatarUrl: null,
        stats: {
          citations: 4,
          publishedWorks: 5,
          publicVaults: 2,
          followersCount: null,
          lmsMastery: null,
        },
      },
      publicVaults: [],
      sharedVaults: [],
      privateLocalVaults: [],
      works: buildMockArtifactsFromBlueprints("@jankiwe"),
      academyNodes: parsedAcademy.nodes,
      academyStatuses: parsedAcademy.statuses,
      constellationGraph: { nodes: [], links: [] },
      constellationNotes: [],
      citations: [],
      portfolioItems: [],
    });

    setVisitorAuth();
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/@jankiwe"]}>
          <Routes>
            <Route path="/:username" element={<PublicReader />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick();
    });

    expect(container.querySelector('[data-testid="scholar-profile-view"]')).not.toBeNull();
    expect(container.textContent).toContain("Jankiwe");
    expect(container.textContent).not.toContain("CC BY-SA 4.0");
    expect(container.textContent).not.toContain("LMS Mastery");
    expect(container.textContent).not.toContain("5 Vault");
    expect(container.querySelectorAll('[data-profile-owner-tab]').length).toBe(0);
    expect(container.querySelector('button[data-profile-tab="works"]')).not.toBeNull();
    expect(container.querySelector('button[data-profile-tab="courses"]')?.textContent).toContain("Network");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-profile-tab="courses"]')?.click();
    });
    expect(container.querySelector('[data-testid="academy-competence-tree"]')).not.toBeNull();
    expect(container.textContent).toContain("Falsafah: Kedaulatan Pengetahuan");
  });

  it("renders owner My Learning tab honestly without static SVG Views, resets on Preview as Visitor, and blocks reserved slugs", async () => {
    vi.spyOn(CommunityDiscoveryService, "loadScholarProfileData").mockResolvedValue({
      scholar: {
        userId: "u-owner",
        handle: "@jankiwe",
        normalizedHandle: "jankiwe",
        name: "Jankiwe Owner",
        initials: "JO",
        title: "Pemilik & Arsitek Pengetahuan Sidra",
        affiliation: null,
        orcid: null,
        bio: "Akun Pendiri Sidra",
        verifiedScholar: true,
        avatarUrl: null,
        stats: {
          citations: 2,
          publishedWorks: 1,
          publicVaults: 1,
          followersCount: null,
          lmsMastery: null,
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
      citations: [],
      portfolioItems: [],
    });

    setOwnerAuth("jankiwe", "Jankiwe Owner");
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/@jankiwe"]}>
          <Routes>
            <Route path="/:username" element={<PublicReader />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick();
    });

    expect(container.querySelectorAll('[data-profile-owner-tab]').length).toBe(1);
    expect(container.querySelector('[data-testid="creator-dashboard-strip"]')).not.toBeNull();
    expect(container.textContent).not.toContain("CC BY-SA 4.0");
    expect(container.textContent).not.toContain("LMS Mastery");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-profile-owner-tab="my_learning"]')?.click();
    });
    expect(container.querySelector('[data-testid="owner-my-learning-panel"]')).not.toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-action="toggle-visitor-preview"]')?.click();
    });
    expect(container.querySelector('[data-testid="visitor-preview-banner"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-profile-owner-tab]').length).toBe(0);
    expect(container.querySelector('[data-testid="creator-dashboard-strip"]')).toBeNull();
    expect(container.querySelector('[data-testid="owner-my-learning-panel"]')).toBeNull();

    await act(async () => {
      root.render(
        <MemoryRouter key="reserved-admin" initialEntries={["/admin"]}>
          <Routes>
            <Route path="/:username" element={<PublicReader />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain("Halaman Tidak Ditemukan");
  });
});
