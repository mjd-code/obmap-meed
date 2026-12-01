import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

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

import DashboardOrchestrator from "@/domains/dashboard/DashboardOrchestrator";
import { DashboardDerivedTreeView } from "@/domains/dashboard/components/DashboardDerivedTreeView";
import { DashboardModalsHost } from "@/domains/dashboard/components/DashboardModalsHost";
import type { DashboardVaultController } from "@/domains/dashboard/shared/hooks/useDashboardVaultController";
import {
  buildDerivedTree,
  buildPortfolioDerivedTree,
  computeCrossVaultTelemetry,
  computeYamlHealthScore,
} from "@/domains/dashboard/shared/utils/dashboardTelemetry";
import {
  buildPresetConfigV4,
  buildStarterNodesForPreset,
} from "@/domains/dashboard/shared/utils/presetVaultSeeder";
import { ScholarProfileView } from "@/domains/community/components/ScholarProfileView";
import { CommunityDiscoveryService } from "@/domains/community/shared/api/CommunityDiscoveryService";
import { useCommunityStore } from "@/domains/community/shared/stores/useCommunityStore";
import { PublicReader } from "@/pages/PublicReader";
import type { Node } from "@/domains/graph/shared/utils/graph.types";
import type { DeepExplorerItem } from "@/domains/workspace/shared/utils/deepExplorerTypes";

const tick = (ms = 20) => new Promise<void>((r) => setTimeout(r, ms));

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc-probe">{loc.pathname + loc.search}</div>;
}

describe("Unified Profile Hub + Domain #13 dashboard + Semantic Cutover", () => {
  let host: HTMLDivElement;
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

  beforeEach(() => {
    useCommunityStore.getState().resetCommunityStore();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    AUTH_MOCK.state.user = null;
    AUTH_MOCK.state.session = null;
    AUTH_MOCK.state.profile = null;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });

  it("computes YAML health score and cross-vault knowledge telemetry accurately", () => {
    const healthyNode: Node = {
      id: "n1",
      name: "Peta Konsep",
      type: "file",
      parentId: null,
      depth: 0,
      content: "---\nepistemic_status: evergreen\nclaim_type: thesis\n---\nIsi",
      tags: [],
    };
    const partialNode: Node = {
      id: "n2",
      name: "Draf Parsial",
      type: "file",
      parentId: null,
      depth: 0,
      content: "---\nepistemic_status: seedling\n---\nIsi",
      tags: [],
    };
    const emptyNode: Node = {
      id: "n3",
      name: "Tanpa YAML",
      type: "file",
      parentId: null,
      depth: 0,
      content: "Konten polos",
      tags: [],
    };

    expect(
      computeYamlHealthScore([healthyNode, partialNode], ["epistemic_status", "claim_type"]),
    ).toBe(75);
    expect(computeYamlHealthScore([emptyNode], ["epistemic_status"])).toBe(0);

    const telemetry = computeCrossVaultTelemetry(
      [
        {
          id: "v1",
          location: "folder",
          cloudSync: true,
          nodes: [healthyNode, emptyNode],
          linkCount: 4,
          orphanedNodes: 1,
          requiredYamlKeys: ["epistemic_status", "claim_type"],
        },
        {
          id: "v2",
          location: "cloud",
          cloudSync: false,
          nodes: [healthyNode],
          linkCount: 2,
          orphanedNodes: 0,
        },
      ],
      3,
      5,
    );

    expect(telemetry.totalVaults).toBe(2);
    expect(telemetry.localCount).toBe(1);
    expect(telemetry.cloudCount).toBe(1);
    expect(telemetry.totalNotes).toBe(3);
    expect(telemetry.totalLinks).toBe(6);
    expect(telemetry.connectedRatio).toBe(67);
    expect(telemetry.yamlHealthPercent).toBe(75);
    expect(telemetry.openKmrCount).toBe(3);
    expect(telemetry.totalBackupCount).toBe(5);
  });

  it("seeds valid Schema v4 config and starter Markdown notes with YAML & wikilinks from Core Presets", () => {
    const cfgAtlas = buildPresetConfigV4("v-atlas", "Atlas Saya", "core-atlas");
    expect(cfgAtlas.meta.schema_version).toBe(4);
    expect(cfgAtlas.mode.primary_mode).toBe("atlas");
    expect(cfgAtlas.views_defaults.default_explorer_view).toBe("diagram");

    const starter = buildStarterNodesForPreset("core-academy", "Kuliah AI");
    expect(starter[0]?.type).toBe("folder");
    expect(starter.filter((n) => n.type === "file")).toHaveLength(3);
    expect(computeYamlHealthScore(starter, ["academy_level", "lms_status", "epistemic_status"])).toBe(100);
    expect(starter[1]?.content).toContain("[[");
  });

  it("redirects /profile?tab=vaults to /@handle?tab=vaults and keeps 3-Pillar TopBar + Owner 4 Zones", async () => {
    AUTH_MOCK.state.user = { id: "u-1", email: "bima@sidra.app" };
    AUTH_MOCK.state.session = { access_token: "tok" };
    AUTH_MOCK.state.profile = {
      id: "u-1",
      user_id: "u-1",
      username: "bima",
      email: "bima@sidra.app",
      display_name: "Bima Cendekia",
      bio: "Peneliti Pengetahuan",
      is_public: true,
      avatar_url: null,
      account_status: "approved",
      preferences: {},
      email_verified: true,
      created_at: "2026-11-20T00:00:00Z",
      updated_at: "2026-11-20T00:00:00Z",
    };

    vi.spyOn(CommunityDiscoveryService, "loadScholarProfileData").mockResolvedValue({
      scholar: {
        userId: "u-1",
        handle: "@bima",
        normalizedHandle: "bima",
        name: "Bima Cendekia",
        initials: "BC",
        title: "Cendekiawan Publik",
        affiliation: null,
        orcid: null,
        bio: "Peneliti Pengetahuan",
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

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/profile?tab=vaults"]}>
          <Routes>
            <Route path="/profile" element={<DashboardOrchestrator />} />
            <Route path="/:username" element={<><LocationProbe /><PublicReader /></>} />
          </Routes>
        </MemoryRouter>,
      );
      await tick();
    });

    expect(host.querySelector('[data-testid="loc-probe"]')?.textContent).toBe("/@bima?tab=vaults");
    expect(host.querySelector('[data-testid="creator-dashboard-strip"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="dashboard-vault-portfolio"]')).not.toBeNull();

    // TopBar tetap strictly 3 Pilar: Explore | Profile | Editor
    const pillarNav = host.querySelector('nav[aria-label="Navigasi 3 Pilar"]');
    expect(pillarNav).not.toBeNull();
    const pillarLabels = Array.from(pillarNav!.querySelectorAll("button")).map((b) => b.textContent?.trim());
    expect(pillarLabels).toEqual(["Explore", "Profile", "Editor"]);
  });

  it("renders Local Owner Hub on /profile when user operates without a public handle", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/profile"]}>
          <Routes>
            <Route path="/profile" element={<DashboardOrchestrator />} />
          </Routes>
        </MemoryRouter>,
      );
      await tick();
    });

    expect(host.querySelector('[data-testid="creator-dashboard-strip"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="dashboard-vault-portfolio"]')).not.toBeNull();
    expect(host.querySelector('[data-profile-owner-tab="workspace_views"]')).toBeNull();
  });

  it("supports keyboard navigation and folder toggling in Derived Tree view", async () => {
    const folder: Node = { id: "f1", name: "Bab 1", content: "", type: "folder", parentId: null, depth: 0, tags: [] };
    const note: Node = { id: "n1", name: "Konsep Dasar", content: "", type: "file", parentId: "f1", depth: 1, tags: [] };
    const item: DeepExplorerItem = {
      id: "n1",
      name: "Konsep Dasar",
      folderPath: "Bab 1",
      type: "file",
      depth: 1,
      tags: [],
      outgoingLinks: [],
      backlinks: ["n2"],
      keyword: "konsep",
      epistemicStatus: "evergreen",
      visibility: "private",
      rawNode: note,
    };
    const tree = buildDerivedTree([item], [folder, note]);
    const onSelectNote = vi.fn();

    await act(async () => {
      root.render(<DashboardDerivedTreeView tree={tree} onSelectNote={onSelectNote} />);
    });

    const treeItems = host.querySelectorAll<HTMLButtonElement>('[role="treeitem"]');
    expect(treeItems.length).toBe(2);

    await act(async () => {
      treeItems[1].click();
    });
    expect(onSelectNote).toHaveBeenCalledWith(item);

    await act(async () => {
      treeItems[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(host.querySelectorAll('[role="treeitem"]').length).toBe(1);
  });

  it("confirms destructive vault delete via ConfirmDestructiveDialog without window.confirm", async () => {
    const windowConfirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const confirmPendingAction = vi.fn().mockResolvedValue(undefined);
    const setPendingConfirm = vi.fn();
    const mockCtrl = {
      exportVaultId: null,
      portfolioVaults: [],
      createPresetId: null,
      setCreatePresetId: vi.fn(),
      isAuthenticated: true,
      handleCreatePresetVault: vi.fn(),
      handleOpenExistingFolderVault: vi.fn(),
      backupVaultId: null,
      setBackupVaultId: vi.fn(),
      backups: {},
      handleRestoreBackup: vi.fn(),
      handleDeleteBackup: vi.fn(),
      handleCreateManualBackup: vi.fn(),
      setExportVaultId: vi.fn(),
      pendingConfirm: { kind: "delete", vaultId: "v-del", vaultName: "Vault Lama" },
      setPendingConfirm,
      confirmPendingAction,
    } as unknown as DashboardVaultController;

    await act(async () => {
      root.render(
        <MemoryRouter>
          <DashboardModalsHost ctrl={mockCtrl} />
        </MemoryRouter>,
      );
      await tick();
    });

    const dialog = document.body.querySelector('[data-testid="confirm-destructive-dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("Vault Lama");

    const confirmBtn = Array.from(dialog!.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Ya, Hapus Vault"),
    );
    expect(confirmBtn).toBeDefined();

    await act(async () => {
      confirmBtn!.click();
      await tick();
    });

    expect(confirmPendingAction).toHaveBeenCalledTimes(1);
    expect(windowConfirmSpy).not.toHaveBeenCalled();
  });

  it("maps outgoingLinksCount into buildPortfolioDerivedTree honestly and migrates legacy profileSubTab safely", async () => {
    const onSelectTreeNote = vi.fn();
    const sampleItems = [
      {
        id: "item-1",
        vaultId: "v-atlas",
        noteId: "note-42",
        title: "Catatan Ontologi",
        noteSlug: "catatan-ontologi",
        workspaceMode: "atlas" as const,
        stage: "evergreen" as const,
        tags: ["filsafat"],
        outgoingLinksCount: 3,
        keyword: "ontologi",
        updatedAt: "Hari ini",
        vaultTitle: "Atlas Filsafat",
      },
    ];

    const portfolioTree = buildPortfolioDerivedTree(sampleItems, [], "all");
    expect(portfolioTree[0]?.children[0]?.item?.outgoingLinks).toHaveLength(3);
    expect(portfolioTree[0]?.children[0]?.item?.backlinks).toEqual([]);

    await act(async () => {
      root.render(
        <DashboardDerivedTreeView tree={portfolioTree} onSelectNote={onSelectTreeNote} />,
      );
    });

    const treeBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="treeitem"]')).find(
      (b) => b.textContent?.includes("Catatan Ontologi"),
    );
    expect(treeBtn).toBeDefined();
    await act(async () => {
      treeBtn!.click();
    });
    expect(onSelectTreeNote).toHaveBeenCalledTimes(1);

    AUTH_MOCK.state.user = { id: "u-1", email: "bima@sidra.app" };
    AUTH_MOCK.state.session = { access_token: "tok" };
    AUTH_MOCK.state.profile = {
      id: "u-1",
      user_id: "u-1",
      username: "bima",
      email: "bima@sidra.app",
      display_name: "Bima Cendekia",
      bio: "Peneliti Pengetahuan",
      is_public: true,
      avatar_url: null,
      account_status: "approved",
      preferences: {},
      email_verified: true,
      created_at: "2026-11-20T00:00:00Z",
      updated_at: "2026-11-20T00:00:00Z",
    };

    vi.spyOn(CommunityDiscoveryService, "loadScholarProfileData").mockResolvedValue({
      scholar: {
        userId: "u-1",
        handle: "@bima",
        normalizedHandle: "bima",
        name: "Bima Cendekia",
        initials: "BC",
        title: "Cendekiawan Publik",
        affiliation: null,
        orcid: null,
        bio: "Peneliti Pengetahuan",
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

    await act(async () => {
      useCommunityStore.getState().setProfileSubTab("workspace_views");
      root.render(
        <MemoryRouter initialEntries={["/@bima"]}>
          <ScholarProfileView handle="bima" />
        </MemoryRouter>,
      );
      await tick();
    });
    expect(useCommunityStore.getState().profileSubTab).toBe("vaults");

    await act(async () => {
      useCommunityStore.getState().setProfileSubTab("private_local");
      await tick();
    });

    expect(useCommunityStore.getState().profileSubTab).toBe("vaults");
    expect(host.querySelector('[data-testid="dashboard-vault-portfolio"]')).not.toBeNull();

    await act(async () => {
      useCommunityStore.getState().setProfileSubTab("constellation");
      await tick();
    });
    expect(useCommunityStore.getState().profileSubTab).toBe("courses");
    expect(host.querySelector('[data-knowledge-subview="constellation"]')).not.toBeNull();

    await act(async () => {
      useCommunityStore.getState().setProfileSubTab("about");
      await tick();
    });
    expect(useCommunityStore.getState().profileSubTab).toBe("courses");
    expect(host.querySelector('[data-knowledge-subview="citations"]')).not.toBeNull();
  });
});
