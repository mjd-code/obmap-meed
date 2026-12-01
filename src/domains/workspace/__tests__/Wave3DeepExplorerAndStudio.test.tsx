import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useNodeStore, useUIStore } from "@/global/stores";
import { sidraAssetsDB } from "@/domains/vault/shared/api/SidraAssetsDB";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { SettingsVaultPublishSection } from "@/domains/settings/components/SettingsVaultPublishSection";
import { SettingsVcsHistoryPanel } from "@/domains/settings/components/SettingsVcsHistoryPanel";
import { AcademyCompetenceTreePanel } from "@/domains/workspace/components/AcademyCompetenceTreePanel";
import { DeepExplorerPanel } from "@/domains/workspace/components/DeepExplorerPanel";
import { IconRibbon } from "@/domains/workspace/components/WorkspaceIconRibbon";
import { EditorModeContractBar } from "@/domains/editor/components/EditorModeContractBar";
import { PropertiesPanel } from "@/domains/editor/components/EditorPropertiesPanel";
import { useSchemaStore } from "@/domains/settings/shared/stores/useSchemaStore";
import { openDeepExplorerTab } from "@/domains/workspace/shared/api/graphCanvasCommands";
import { useAcademyTreeStore } from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import {
  getWorkspaceModeContract,
  inspectNoteForWorkspaceMode,
} from "@/domains/workspace/shared/utils/workspaceModeContracts";

const STABLE_AUTH = vi.hoisted(() => ({
  user: { id: "user-w3", email: "aras@sidra.app" },
  session: { access_token: "token-w3" },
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

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function setSelectValue(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
  setter?.call(select, value);
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("Stage 02 Wave 3: Deep Explorer (4 Lenses), Academy Tree, Publish Matrix & VCS Studio", () => {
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

  beforeEach(() => {
    localStorage.clear();
    useNodeStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
    useWorkspaceStore.getState().resetLayout();
    useAcademyTreeStore.getState().resetAcademyTree();
    useWorkspaceVcsStudioStore.getState().resetVcsStudio();
    useSettingsHubStore.getState().reset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("AC-1..AC-4 (canvas-and-views.md): switches Explorer Views (Table, Cards, Tree) & Solvers with zero static SVG, isolates volatile tab state from .sidra/config.json, and performs real Physical Refactoring with Visual Diff preview (zero #reorg-* tags)", async () => {
    const initialDefaultView = useSidraConfigStore.getState().config.deep_explorer.default_view;
    const initialReorgBy = useSidraConfigStore.getState().config.deep_explorer.reorganize_by;

    await act(async () => {
      root.render(<DeepExplorerPanel surface="workspace_tab" />);
    });

    // AC-2: Zero static <svg viewBox="0 0 520 ..."> theater anywhere in Explorer Views
    expect(container.querySelector('[data-active-lens="graph"]')).not.toBeNull();
    expect(container.querySelector('svg[viewBox^="0 0 520"]')).toBeNull();
    expect(container.querySelector('[data-testid="explorer-open-interactive-canvas"]')).not.toBeNull();

    // Switch to Solvers (diagram) view -> volatile state updates without mutating .sidra/config.json (AC-3)
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-explorer-lens="diagram"]')?.click();
    });
    expect(container.querySelector('[data-active-lens="diagram"]')).not.toBeNull();
    expect(container.querySelector('svg[viewBox^="0 0 520"]')).toBeNull();
    expect(container.querySelector('[data-testid="deterministic-solver-projection"]')).not.toBeNull();
    expect(useSidraConfigStore.getState().config.deep_explorer.default_view).toBe(initialDefaultView);
    expect(useWorkspaceStore.getState().getActiveLeaf()?.view.explorerState?.activeView).toBe("diagram");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-diagram-solver="fishbone"]')?.click();
    });
    expect(useWorkspaceStore.getState().getActiveLeaf()?.view.explorerState?.diagramSolver).toBe("fishbone");

    // Switch to Table, Cards, and Tree Explorer Views + inline YAML property editing
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-explorer-lens="table"]')?.click();
    });
    expect(container.querySelector("table")).not.toBeNull();

    // Inline YAML epistemic_status cycling from Table view updates note frontmatter
    const cycleBtn = container.querySelector<HTMLButtonElement>('button[data-cycle-epistemic-node="2"]');
    expect(cycleBtn).not.toBeNull();
    await act(async () => {
      cycleBtn!.click();
    });
    expect(useNodeStore.getState().nodes.find((n) => n.id === "2")?.content).toContain("epistemic_status:");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-explorer-lens="cards"]')?.click();
    });
    expect(container.querySelector('[data-active-lens="cards"]')).not.toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-explorer-lens="tree"]')?.click();
    });
    expect(container.querySelector('[data-testid="explorer-tree-view"]')).not.toBeNull();

    // Change Group By dimension -> volatile in workspace-state.json until "Simpan Default Vault" is clicked
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-reorganize-by="properties"]')?.click();
    });
    expect(useSidraConfigStore.getState().config.deep_explorer.reorganize_by).toBe(initialReorgBy);
    expect(useWorkspaceStore.getState().getActiveLeaf()?.view.explorerState?.reorganizeBy).toBe("properties");
    expect(container.textContent).toContain("epistemic_status:");

    // Explicit "Simpan Default Vault" persists volatile view/filter to .sidra/config.json (Scope B)
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="save-explorer-vault-defaults"]')?.click();
    });
    expect(useSidraConfigStore.getState().config.deep_explorer.reorganize_by).toBe("properties");
    expect(useSidraConfigStore.getState().config.deep_explorer.default_view).toBe("tree");

    // AC-4: Virtual Grouping guarantees 0 node mutations
    const snapshotBeforeVirtual = JSON.stringify(useNodeStore.getState().nodes);
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-action="apply-restructure"]')?.click();
    });
    expect(container.querySelector('[data-testid="physical-sync-confirm"]')).toBeNull();
    expect(JSON.stringify(useNodeStore.getState().nodes)).toBe(snapshotBeforeVirtual);

    // AC-4: Physical Sync shows Visual Diff preview and performs real folder reparenting (zero #reorg-* tags)
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-restructure-mode="physical_file_sync"]')?.click();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-action="apply-restructure"]')?.click();
    });

    const confirmBanner = container.querySelector('[data-testid="physical-sync-confirm"]');
    expect(confirmBanner).not.toBeNull();
    const diffPreview = container.querySelector('[data-testid="physical-sync-diff-preview"]');
    expect(diffPreview).not.toBeNull();
    expect(diffPreview?.textContent).toContain("- /");
    expect(diffPreview?.textContent).toContain("+ /");
    expect(JSON.stringify(useNodeStore.getState().nodes)).toBe(snapshotBeforeVirtual);

    const confirmBtn = Array.from(confirmBanner!.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Konfirmasi Sync Fisik"),
    );
    await act(async () => {
      confirmBtn!.click();
    });
    expect(container.querySelector('[data-testid="physical-sync-confirm"]')).toBeNull();
    const updatedFileNode = useNodeStore.getState().nodes.find((n) => n.id === "2");
    expect(updatedFileNode?.tags.some((t) => t.startsWith("reorg-"))).toBe(false);
    const parentFolder = useNodeStore
      .getState()
      .nodes.find((n) => n.id === updatedFileNode?.parentId && n.type === "folder");
    expect(parentFolder).toBeDefined();
  });

  it("AC-1 & AC-3: opens unified Explorer Views Workspace Tab via IconRibbon command without dirtying .sidra/config.json", async () => {
    const defaultViewBefore = useSidraConfigStore.getState().config.deep_explorer.default_view;

    await act(async () => {
      root.render(
        <IconRibbon
          activeTool={null}
          onToolSelect={vi.fn()}
          onOpenDeepExplorer={() => openDeepExplorerTab("cards")}
        />,
      );
    });

    // AC-1: Consolidated Ribbon has 'canvas' and 'explorer' (zero duplicate 'graph' / 'mindmap' / 'deep-explorer' buttons)
    expect(container.querySelector('[data-ribbon-item-id="canvas"]')).not.toBeNull();
    expect(container.querySelector('[data-ribbon-item-id="explorer"]')).not.toBeNull();
    expect(container.querySelector('[data-ribbon-item-id="mindmap"]')).toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-ribbon-item-id="explorer"]')?.click();
    });

    const activeLeaf = useWorkspaceStore.getState().getActiveLeaf();
    expect(activeLeaf?.view.type).toBe("explorer");
    expect(activeLeaf?.view.title).toBe("Explorer Views");
    expect(activeLeaf?.view.explorerState?.activeView).toBe("cards");
    expect(useSidraConfigStore.getState().config.deep_explorer.default_view).toBe(defaultViewBefore);
  });

  it("unlocks locked Academy prerequisite node on mastery and enforces .sidra/config.json max_files limit", async () => {
    await act(async () => {
      root.render(<AcademyCompetenceTreePanel />);
    });

    // Vault baru tanpa catatan Academy menampilkan empty state + tombol buat struktur starter nyata
    const initBtn = container.querySelector<HTMLButtonElement>('[data-testid="academy-init-starter"]');
    expect(initBtn).not.toBeNull();
    await act(async () => {
      initBtn!.click();
      await new Promise((r) => setTimeout(r, 10));
    });

    const academyNodes = useAcademyTreeStore.getState().nodes;
    const silabusNode = academyNodes.find((n) => n.level === "silabus")!;
    const rpsNode = academyNodes.find((n) => n.level === "rps")!;
    expect(silabusNode).toBeDefined();
    expect(rpsNode).toBeDefined();
    expect(
      container.querySelector(`button[data-academy-node-id="${rpsNode.id}"]`)?.getAttribute("data-academy-status"),
    ).toBe("locked");

    // Wave 2D (study-mode.md AC-2): Author View is never locked by Prerequisite Gate, while Learner View enforces the gate
    expect(useAcademyTreeStore.getState().viewRole).toBe("learner");
    expect(useAcademyTreeStore.getState().evaluateNodeAccess(rpsNode.id).sealedByGate).toBe(true);
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-study-view-role="author"]')?.click();
    });
    expect(useAcademyTreeStore.getState().viewRole).toBe("author");
    expect(useAcademyTreeStore.getState().evaluateNodeAccess(rpsNode.id).sealedByGate).toBe(false);
    expect(useAcademyTreeStore.getState().evaluateNodeAccess(rpsNode.id).readOnlyPreview).toBe(false);
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-study-view-role="learner"]')?.click();
    });
    expect(useAcademyTreeStore.getState().viewRole).toBe("learner");

    // Wave 2D (study-mode.md AC-1 & AC-2): Quiz mastery persists to SidraAssetsDB learner_progress with zero mutation to master .md files
    const masterNodesSnapshotBeforeQuiz = JSON.stringify(useNodeStore.getState().nodes);
    const quizOption0 = container.querySelector<HTMLButtonElement>('button[data-quiz-option-index="0"]');
    expect(quizOption0).not.toBeNull();
    await act(async () => {
      quizOption0!.click();
    });

    expect(useAcademyTreeStore.getState().statuses[silabusNode.id]).toBe("mastered");
    expect(useAcademyTreeStore.getState().statuses[rpsNode.id]).toBe("available");
    expect(JSON.stringify(useNodeStore.getState().nodes)).toBe(masterNodesSnapshotBeforeQuiz);
    expect(sidraAssetsDB.getLearnerProgressSync("local-default")[silabusNode.id]?.status).toBe("mastered");
    expect(
      container.querySelector(`button[data-academy-node-id="${rpsNode.id}"]`)?.getAttribute("data-academy-status"),
    ).toBe("available");

    // Select unlocked RPS node and grow 3 real .md student sub-nodes (max_files_per_submission=3)
    await act(async () => {
      container.querySelector<HTMLButtonElement>(`button[data-academy-node-id="${rpsNode.id}"]`)?.click();
    });

    const input = container.querySelector<HTMLInputElement>('input[aria-label="Judul sub-node pelajar"]');
    expect(input).not.toBeNull();
    const submitSubNode = () =>
      Array.from(container.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("Tumbuhkan Sub-Node"),
      );

    for (const title of ["jawaban-pertama", "jawaban-kedua", "jawaban-ketiga"]) {
      await act(async () => {
        setInputValue(input!, title);
      });
      await act(async () => {
        submitSubNode()?.click();
        await new Promise((r) => setTimeout(r, 10));
      });
    }

    const rpsUpdated = useAcademyTreeStore.getState().nodes.find((n) => n.id === rpsNode.id);
    expect(rpsUpdated?.studentSubNodes).toHaveLength(3);
    expect(rpsUpdated?.studentSubNodes.some((s) => s.title === "jawaban-ketiga.md")).toBe(true);
    expect(useNodeStore.getState().nodes.some((n) => n.name === "jawaban-ketiga")).toBe(true);

    // 4th submission exceeds max_files_per_submission=3 and is rejected
    const blocked = useAcademyTreeStore.getState().addStudentSubNode(rpsNode.id, "jawaban-keempat");
    expect(blocked).toEqual({ ok: false, reason: "max_files_reached" });
  });

  it("persists Publish Note Matrix overrides and Version Policy controls to .sidra/config.json", async () => {

    await act(async () => {
      root.render(
        <div className="space-y-6">
          <SettingsVaultPublishSection />
          <SettingsVcsHistoryPanel />
        </div>,
      );
    });

    // Lock note "2" (Getting Started) as private
    const lockBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Kunci private Getting Started"]');
    expect(lockBtn).not.toBeNull();
    await act(async () => {
      lockBtn!.click();
    });
    expect(useSidraConfigStore.getState().config.publishing.node_overrides["2"]?.visibility).toBe("private");

    // Override Public Format on note "4" (Core Concepts) and toggle Unpublish -> Publish
    const lensSelect = container.querySelector<HTMLSelectElement>('select[aria-label="Public Format Core Concepts"]');
    expect(lensSelect).not.toBeNull();
    await act(async () => {
      setSelectValue(lensSelect!, "course");
    });
    expect(useSidraConfigStore.getState().config.publishing.node_overrides["4"]?.lens).toBe("course");

    const row4 = container.querySelector('[data-publish-note-id="4"]');
    const publishToggleBtn = Array.from(row4!.querySelectorAll("button")).find((b) =>
      b.textContent === "Unpublish" || b.textContent === "Publish",
    );
    await act(async () => {
      publishToggleBtn!.click();
    });
    expect(useSidraConfigStore.getState().config.publishing.node_overrides["4"]).toEqual({
      visibility: "shared",
      lens: "course",
    });

    // Backup schedule, retention policy, and Open Versions CTA
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[data-backup-schedule="hourly"]')?.click();
      container.querySelector<HTMLButtonElement>('button[data-retention-count="50"]')?.click();
    });
    expect(useSidraConfigStore.getState().config.access.auto_backup_schedule).toBe("hourly");

    const openVersionsBtn = container.querySelector<HTMLButtonElement>('[data-testid="open-versions-sidebar"]');
    expect(openVersionsBtn).not.toBeNull();
    await act(async () => {
      openVersionsBtn!.click();
    });
    expect(useUIStore.getState().activeRightTool).toBe("vcs");
    expect(useUIStore.getState().rightSidebarOpen).toBe(true);
  });

  it("Wave 2C (workspace-modes.md AC-1..AC-4): enforces Freeform (zero warnings/gates), Atlas (Claim/Evidence Inspector + orphan hints), and Studio (Focus Editor + Chapters + Live Preview + Pre-Publish Checklist)", async () => {
    // 1. Freeform Mode: priorityOrder=1, suppresses required YAML warnings even if schema has required rules
    useSchemaStore.getState().setStrictMode(true);
    useSchemaStore.getState().addProperty({ key: "claim_type", type: "select", required: true, visibility: "always" });
    expect(getWorkspaceModeContract("freeform").priorityOrder).toBe(1);
    expect(getWorkspaceModeContract("freeform").suppressYamlWarnings).toBe(true);

    let noteContent = "# Catatan Bebas Tanpa YAML\n\nIsi pemikiran bebas.";
    await act(async () => {
      root.render(
        <div>
          <EditorModeContractBar value={noteContent} onChange={(next) => { noteContent = next; }} />
          <PropertiesPanel value={noteContent} onChange={(next) => { noteContent = next; }} />
        </div>,
      );
    });

    // Freeform renders no mode contract bar and zero "Missing:" YAML warnings
    expect(container.querySelector('[data-testid="editor-mode-contract-bar"]')).toBeNull();
    await act(async () => {
      container.querySelector<HTMLButtonElement>("header button")?.click();
    });
    expect(container.textContent).not.toContain("Missing:");

    // 2. Atlas Mode: priorityOrder=2, Claim & Evidence Inspector + non-blocking Orphan Hint
    expect(getWorkspaceModeContract("atlas").priorityOrder).toBe(2);
    act(() => {
      useSidraConfigStore.getState().stagePreset("core-atlas");
      useSidraConfigStore.getState().confirmApplyPreset();
    });

    await act(async () => {
      root.render(
        <EditorModeContractBar
          value={noteContent}
          onChange={(next) => {
            noteContent = next;
          }}
          backlinksCount={0}
        />,
      );
    });

    expect(container.querySelector('[data-active-mode-contract="atlas"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="atlas-orphan-hint"]')).not.toBeNull();

    // Selecting "thesis" claim role writes claim_type: thesis into YAML frontmatter losslessly
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-atlas-claim-role="thesis"]')?.click();
    });
    expect(noteContent).toContain("claim_type: thesis");
    expect(noteContent).toContain("# Catatan Bebas Tanpa YAML");

    // 3. Studio Mode: priorityOrder=3, Chapters outline, Focus Editor toggle, Live Reader Preview toggle, & Pre-Publish Checklist
    expect(getWorkspaceModeContract("studio").priorityOrder).toBe(3);
    act(() => {
      useSidraConfigStore.getState().stagePreset("core-studio");
      useSidraConfigStore.getState().confirmApplyPreset();
    });

    const studioDoc = [
      "---",
      "status: in_review",
      "epistemic_status: evergreen",
      "author: \"@cendekia\"",
      "license: CC BY-SA 4.0",
      "summary: Esai mendalam tentang arsitektur pengetahuan lokal.",
      "---",
      "",
      "# Bab 1 Pendahuluan",
      "Paragraf pembuka yang terhubung ke [[Referensi Utama]].",
      "",
      "## Bab 2 Sintesis",
      "Analisis lanjutan.",
    ].join("\n");

    const inspection = inspectNoteForWorkspaceMode({ mode: "studio", content: studioDoc, backlinksCount: 2 });
    expect(inspection.chapters).toHaveLength(2);
    expect(inspection.studioReadyCount).toBe(4);

    let livePreviewOpen = false;
    let focusOpen = false;
    await act(async () => {
      root.render(
        <EditorModeContractBar
          value={studioDoc}
          onChange={() => {}}
          livePreviewOpen={livePreviewOpen}
          onToggleLivePreview={() => {
            livePreviewOpen = !livePreviewOpen;
          }}
          focusMode={focusOpen}
          onToggleFocusMode={() => {
            focusOpen = !focusOpen;
          }}
        />,
      );
    });

    expect(container.querySelector('[data-active-mode-contract="studio"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="studio-checklist-score"]')?.textContent).toContain("4/4");
    expect(container.querySelector('[data-testid="studio-chapters-strip"]')?.textContent).toContain("Bab 1 Pendahuluan");
    expect(container.querySelector('[data-testid="studio-chapters-strip"]')?.textContent).toContain("Bab 2 Sintesis");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="studio-focus-toggle"]')?.click();
      container.querySelector<HTMLButtonElement>('[data-testid="studio-live-preview-toggle"]')?.click();
    });
    expect(focusOpen).toBe(true);
    expect(livePreviewOpen).toBe(true);
  });
});
