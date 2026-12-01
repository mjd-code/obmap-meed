import fs from "node:fs";
import path from "node:path";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PolicyEngine } from "@/domains/auth/shared/api/policyEngine";
import { ShareModal } from "@/domains/collaboration/components/ShareModal";
import { metadataCache } from "@/domains/metadata/shared/api/MetadataCache";
import { useIndexedNodes, useMetadataVersion } from "@/domains/metadata/shared/hooks/useMetadataCache";
import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import { SettingsWorkspacePresetSection } from "@/domains/settings/components/SettingsWorkspacePresetSection";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { SETTINGS_CATALOG } from "@/domains/settings/shared/utils/settingsCatalogData";
import { AcademyCompetenceTreePanel } from "@/domains/workspace/components/AcademyCompetenceTreePanel";
import { StatusBar } from "@/domains/workspace/components/WorkspaceStatusBar";
import { useAcademyTreeStore } from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useNodeStore, useVaultStore } from "@/global/stores";
import type { Node } from "@/domains/graph/shared/utils/graph.types";

const STABLE_AUTH = vi.hoisted(() => ({
  user: null,
  session: null,
  profile: null,
  loading: false,
  signOut: async () => {},
  updatePassword: async () => ({ error: null }),
  updateProfile: async () => ({ error: null }),
  deleteAccount: async () => ({ error: null }),
  refreshProfile: async () => {},
}));

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => STABLE_AUTH,
}));

const tick = (ms = 20) => new Promise<void>((r) => setTimeout(r, ms));

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("Stage 02 (v0.1.0 feat/stage-02-main-app): Main App Consolidation & Feature Parity", () => {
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
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    metadataCache.clear();
    useThemeStore.getState().resetTheme();
    useSettingsHubStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
    useWorkspaceVcsStudioStore.getState().resetVcsStudio();
    useAcademyTreeStore.getState().resetAcademyTree();
    useUIStore.getState().reset();
    useWorkspaceStore.getState().resetLayout();
    useNodeStore.setState({ nodes: [], selectedNode: null });
    useVaultStore.setState({ currentVaultId: null, saveStatus: "idle" });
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

  it("1. Preserves 47/47 Workspace Settings Dual Navigator #symbol DOM anchors", async () => {
    const dirs = [
      path.resolve(process.cwd(), "src/domains/settings/components"),
      path.resolve(process.cwd(), "src/domains/editor/components"),
      path.resolve(process.cwd(), "src/domains/workspace/components"),
    ];
    let combined = "";
    for (const dir of dirs) {
      for (const file of fs.readdirSync(dir)) {
        if (file.endsWith(".tsx")) {
          combined += "\n" + fs.readFileSync(path.join(dir, file), "utf8");
        }
      }
    }

    const catalogIds = SETTINGS_CATALOG.flatMap((sub) => sub.sections.map((s) => s.id));
    expect(catalogIds.length).toBe(48);
    expect(catalogIds).not.toContain("personal-access-tokens");
    expect(catalogIds).toContain("danger-zone");
    const missing = catalogIds.filter(
      (id) =>
        !combined.includes(`id="${id}"`) &&
        !combined.includes(`id='${id}'`) &&
        !combined.includes(`actionsSectionId="${id}"`) &&
        !combined.includes(`editorSectionId="${id}"`),
    );
    expect(missing).toEqual([]);

    // Verify key newly-wired DOM IDs resolve in live rendered SettingsHub sections
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub active="vault_canvas_views" mode="full_page" />
        </MemoryRouter>,
      );
    });
    expect(document.getElementById("deterministic-solvers")).toBeTruthy();
    expect(document.getElementById("keyboard-navigation")).toBeTruthy();

    await act(async () => {
      useSettingsHubStore.getState().selectSettings("personal_advanced");
      await tick();
    });
    expect(document.getElementById("personal-config-actions")).toBeTruthy();
    expect(document.getElementById("personal-raw-json")).toBeTruthy();

    await act(async () => {
      useSettingsHubStore.getState().selectSettings("vault_import_export");
      await tick();
    });
    expect(document.getElementById("import-vault")).toBeTruthy();
    expect(document.getElementById("export-vault")).toBeTruthy();
  });

  it("2. Workspace Modes AC-2..AC-4: Mini Helps, Custom Preset CRUD + Persistence & Tab Lens Override", async () => {
    await act(async () => {
      root.render(
        <div>
          <SettingsWorkspacePresetSection />
          <StatusBar />
        </div>,
      );
    });

    // Mini Instruction-Helps shows Plaintext Sovereignty & updates on staged preset
    const miniHelp = container.querySelector('[data-testid="preset-mini-helps"]');
    expect(miniHelp?.textContent).toContain("Plaintext Sovereignty");
    const atlasCard = container.querySelector('[data-workspace-preset-id="core-atlas"]');
    const stageBtn = Array.from(atlasCard?.querySelectorAll("button") ?? []).find((b) =>
      b.textContent?.includes("Pratinjau"),
    );
    await act(async () => {
      stageBtn?.click();
    });
    expect(container.querySelector('[data-testid="preset-mini-helps"]')?.textContent).toContain(
      "Atlas",
    );

    // Custom Preset CRUD & localStorage persistence
    let createdId = "";
    await act(async () => {
      const created = useSidraConfigStore.getState().createCustomPreset("Riset Arsitektur", "Awal");
      createdId = created.id;
      useSidraConfigStore.getState().updateCustomPreset(createdId, {
        name: "Riset Arsitektur v2",
        description: "Terbarui",
      });
    });
    const stored = JSON.parse(localStorage.getItem("sidra-custom-presets") ?? "[]") as Array<{
      id: string;
      name: string;
      description: string;
    }>;
    expect(stored.find((p) => p.id === createdId)?.name).toBe("Riset Arsitektur v2");

    // Per-tab volatile Explorer View & Quick View Switcher in StatusBar does not mutate .sidra/config.json
    const baseMode = useSidraConfigStore.getState().config.mode.primary_mode;
    const baseDefaultView = useSidraConfigStore.getState().config.deep_explorer.default_view;
    const modeTrigger = container.querySelector('[data-testid="active-workspace-mode-trigger"]') as HTMLButtonElement;
    expect(modeTrigger).toBeTruthy();
    await act(async () => {
      modeTrigger.click();
    });
    const treeOpt = document.body.querySelector('[data-statusbar-quick-view="tree"]') as HTMLButtonElement;
    await act(async () => {
      treeOpt.click();
    });
    expect(useWorkspaceStore.getState().getActiveLeaf()?.view.type).toBe("explorer");
    expect(useWorkspaceStore.getState().getActiveLeaf()?.view.explorerState?.activeView).toBe("tree");
    expect(useSidraConfigStore.getState().config.mode.primary_mode).toBe(baseMode);
    expect(useSidraConfigStore.getState().config.deep_explorer.default_view).toBe(baseDefaultView);
  });

  it("3. ShareModal: Private Vault + Node Publish, Notion Role Grants & Version History routing", async () => {
    const sampleNode: Node = {
      id: "note-public-1",
      name: "Catatanku.md",
      type: "file",
      parentId: null,
      content: "# Hello Sidra",
      tags: ["riset"],
      wikilinks: [],
      x: 0,
      y: 0,
    };
    useNodeStore.setState({ nodes: [sampleNode], selectedNode: sampleNode });
    useSidraConfigStore.getState().patchPublishing({ visibility: "private" });

    await act(async () => {
      root.render(<ShareModal />);
    });

    await act(async () => {
      useUIStore.getState().openShareDrawer({ tab: "publish", scope: "node" });
    });

    const modal = document.body.querySelector('[data-testid="share-modal"]');
    expect(modal).toBeTruthy();

    // Node-level publish inside private vault
    const formatInitSelect = modal!.querySelector<HTMLSelectElement>("#share-popover-format-init")!;
    const publishBtn = modal!.querySelector<HTMLButtonElement>('[data-testid="publish-snapshot-btn"]')!;
    await act(async () => {
      formatInitSelect.value = "publication";
      formatInitSelect.dispatchEvent(new Event("change", { bubbles: true }));
      publishBtn.click();
    });

    const pubCfg = useSidraConfigStore.getState().config.publishing;
    expect(pubCfg.visibility).toBe("private");
    expect(pubCfg.node_overrides["note-public-1"]).toEqual({
      lens: "publication",
      visibility: "public_listed",
    });
    expect(
      PolicyEngine.can(
        { userId: null },
        "note:read_public",
        { visibility: pubCfg.node_overrides["note-public-1"].visibility },
      ),
    ).toBe(true);

    // Give Access as Editor in Share tab
    await act(async () => {
      useUIStore.getState().setShareDrawerTab("share");
    });
    const handleInput = modal!.querySelector('input[aria-label="Email or handle to invite"]') as HTMLInputElement;
    const roleSelect = modal!.querySelector('select[aria-label="Invite permission role"]') as HTMLSelectElement;
    await act(async () => {
      setInputValue(handleInput, "@dr.hani");
      roleSelect.value = "editor";
      roleSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const grantBtn = modal!.querySelector('[data-testid="grant-access-submit"]') as HTMLButtonElement;
    await act(async () => {
      grantBtn.click();
    });
    expect(useWorkspaceVcsStudioStore.getState().accessGrants[0]).toMatchObject({
      handle: "@dr.hani",
      role: "editor",
    });

    // Version history footer routes straight to Right Sidebar Version History
    await act(async () => {
      modal!.querySelector<HTMLButtonElement>('[data-testid="share-open-history-btn"]')?.click();
    });
    expect(useUIStore.getState().activeRightTool).toBe("vcs");
    expect(useUIStore.getState().rightSidebarOpen).toBe(true);
  });

  it("4. Academy AC-1..AC-3: Prerequisite unlock, extension policy guard & Student Sub-Node -> KMR", async () => {
    await act(async () => {
      root.render(<AcademyCompetenceTreePanel />);
    });

    const initBtn = container.querySelector<HTMLButtonElement>('[data-testid="academy-init-starter"]');
    expect(initBtn).toBeTruthy();
    await act(async () => {
      initBtn!.click();
      await tick();
    });

    const rpsNode = useAcademyTreeStore.getState().nodes.find((n) => n.level === "rps")!;
    expect(useAcademyTreeStore.getState().statuses[rpsNode.id]).toBe("locked");
    const opt0 = container.querySelector('[data-quiz-option-index="0"]') as HTMLButtonElement;
    await act(async () => {
      opt0.click();
      await tick();
    });
    expect(useAcademyTreeStore.getState().statuses[rpsNode.id]).toBe("available");

    const blocked = useAcademyTreeStore.getState().addStudentSubNode(rpsNode.id, "malware.exe");
    expect(blocked).toEqual({ ok: false, reason: "disallowed_extension" });

    await act(async () => {
      useAcademyTreeStore.getState().selectNode(rpsNode.id);
      useAcademyTreeStore.getState().addStudentSubNode(rpsNode.id, "riset-dag.md");
      await tick();
    });
    const rpsUpdated = useAcademyTreeStore.getState().nodes.find((n) => n.id === rpsNode.id)!;
    const sub = rpsUpdated.studentSubNodes.find((s) => s.title === "riset-dag.md");
    expect(sub?.status).toBe("draft");

    const kmrCountBefore = useWorkspaceVcsStudioStore.getState().mergeRequests.length;
    const risetSubCard = Array.from(container.querySelectorAll("[data-student-subnode-id]")).find(
      (el) => el.textContent?.includes("riset-dag.md"),
    );
    const kmrBtn = risetSubCard?.querySelector('[data-action="submit-academy-kmr"]') as HTMLButtonElement | null;
    expect(kmrBtn).toBeTruthy();
    await act(async () => {
      kmrBtn!.click();
      await tick();
    });

    const updatedSub = useAcademyTreeStore
      .getState()
      .nodes.find((n) => n.id === rpsNode.id)!
      .studentSubNodes.find((s) => s.title === "riset-dag.md");
    expect(updatedSub?.status).toBe("submitted");
    expect(updatedSub?.kmrId).toBeTruthy();
    expect(useWorkspaceVcsStudioStore.getState().mergeRequests.length).toBe(kmrCountBefore + 1);
  });

  it("5. MetadataCache deferred notify eliminates React setState-in-render warnings", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    function GraphAndListenerHarness({ items }: { items: Node[] }) {
      const indexed = useIndexedNodes(items);
      const version = useMetadataVersion();
      return (
        <div data-testid="meta-harness" data-version={String(version)}>
          {indexed.map((n) => n.wikilinks.join(",")).join("|")}
        </div>
      );
    }

    function Wrapper() {
      const [items, setItems] = useState<Node[]>([
        {
          id: "n-1",
          name: "Alpha.md",
          type: "file",
          parentId: null,
          content: "Initial note with [[Beta]]",
          tags: [],
          wikilinks: [],
          x: 0,
          y: 0,
        },
      ]);
      return (
        <div>
          <GraphAndListenerHarness items={items} />
          <button
            type="button"
            data-testid="bump-node"
            onClick={() =>
              setItems((prev) => [
                { ...prev[0], content: "Updated [[Beta]] #graph" },
              ])
            }
          >
            Update
          </button>
        </div>
      );
    }

    await act(async () => {
      root.render(<Wrapper />);
      await tick();
    });
    expect(container.querySelector('[data-testid="meta-harness"]')?.textContent).toBe("Beta");

    await act(async () => {
      (container.querySelector('[data-testid="bump-node"]') as HTMLButtonElement).click();
      await tick();
    });

    const setStateWarnings = errorSpy.mock.calls.filter((args) =>
      String(args[0]).includes("Cannot update a component"),
    );
    expect(setStateWarnings).toEqual([]);
  });
});
