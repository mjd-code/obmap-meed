import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareModal } from "@/domains/collaboration/components/ShareModal";
import { useGraphData } from "@/domains/graph/shared/hooks/useGraphData";
import { globalGraphInteractionStore } from "@/domains/graph/shared/stores/useGraphInteractionStore";
import { defaultGraphConfig, useGraphStore } from "@/domains/graph/shared/stores/useGraphStore";
import { metadataCache } from "@/domains/metadata/shared/api/MetadataCache";
import {
  mapSolverToLayoutMode,
  unifiedConfigEngine,
} from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { useSchemaStore } from "@/domains/settings/shared/stores/useSchemaStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { BUILT_IN_PRESETS } from "@/domains/settings/shared/utils/presetCatalog";
import { validateAppConfigJson } from "@/domains/settings/shared/utils/configSchemaValidator";
import { isMissingColumnOrSchemaError } from "@/global/api/supabaseSchemaFallback";
import {
  buildBlueprintVaultArtifacts,
  IDEAL_WORKING_VAULT_BLUEPRINTS,
} from "@/domains/vault/shared/utils/idealWorkingVaultsBlueprint";
import { IDEAL_WORKING_VAULT_META } from "@/domains/vault/shared/utils/idealWorkingVaultsMeta";
import { sidraAssetsDB } from "@/domains/vault/shared/api/SidraAssetsDB";
import { computeRealNodeDiff } from "@/domains/vcs/shared/utils/vcsLiveDiff";
import { AcademyEditorStudyDock } from "@/domains/workspace/components/AcademyEditorStudyDock";
import { addNodeAction } from "@/domains/workspace/shared/api/workspaceActions";
import { deriveAcademyTreeFromNodes } from "@/domains/workspace/shared/utils/academyVaultParser";
import { useAcademyTreeStore } from "@/domains/workspace/shared/stores/useAcademyTreeStore";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useNodeStore, useVaultStore, type Node } from "@/global/stores";

const mockAuthState = vi.hoisted(() => ({
  user: null,
  profile: null,
  isLoading: false,
  isAuthenticated: false,
  signOut: async () => {},
  refreshProfile: async () => {},
}));

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => mockAuthState,
}));

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      out.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("Sidra v0.1.1: Live Engines, Real Vault Persistence & 5 Ideal Working Vaults", () => {
  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
  });

  beforeEach(async () => {
    localStorage.clear();
    await sidraAssetsDB.clearAll();
    metadataCache.clear();
    useNodeStore.setState({ nodes: [], selectedNode: null });
    useVaultStore.setState({ currentVaultId: null, saveStatus: "idle" });
    useUIStore.getState().reset();
    useWorkspaceStore.getState().resetLayout();
    useThemeStore.getState().resetTheme();
    useSchemaStore.getState().resetSchema();
    useAcademyTreeStore.getState().resetAcademyTree();
    useWorkspaceVcsStudioStore.getState().resetVcsStudio();
    useSidraConfigStore.getState().resetStore();
    useUserPreferencesStore.getState().resetPreferences();
    unifiedConfigEngine.resetForTesting();
    await unifiedConfigEngine.flush();
  });

  it("1. Zero fake demo personas remain in non-test production source code", () => {
    const srcFiles = collectSourceFiles(path.resolve(process.cwd(), "src"));
    const forbidden = /dr\.aras\.wicaksono|nadia\.putri|hendra\.wijaya|siti\.aisyah|raka\.pratama/;
    const offenders: string[] = [];
    for (const f of srcFiles) {
      const content = fs.readFileSync(f, "utf8");
      if (forbidden.test(content)) {
        offenders.push(path.relative(process.cwd(), f));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("2. Applying Built-in Presets propagates live to Graph Layout/Connectors/Orphans & YAML Schema while preserving Scope A Theme", () => {
    const studioPreset = BUILT_IN_PRESETS.find((p) => p.id === "core-studio")!;
    act(() => {
      useSidraConfigStore.getState().stagePreset(studioPreset.id);
      useSidraConfigStore.getState().confirmApplyPreset();
    });

    expect(useSidraConfigStore.getState().config.mode.primary_mode).toBe("studio");
    expect(useThemeStore.getState().appearance.presetId).toBe("sidra-midnight");
    expect(globalGraphInteractionStore.getState().layoutMode).toBe("timeline");
    expect(useGraphStore.getState().config.links.branchLineStyle).toBe("orthogonal");
    expect(useGraphStore.getState().config.topology.hideOrphanNodes).toBe(true);
    expect(useSchemaStore.getState().schema.strictMode).toBe(true);
    expect(
      useSchemaStore.getState().schema.properties.filter((p) => p.required).map((p) => p.key),
    ).toEqual(
      expect.arrayContaining(["status", "epistemic_status", "author", "license"]),
    );

    const academyPreset = BUILT_IN_PRESETS.find((p) => p.id === "core-academy")!;
    act(() => {
      useSidraConfigStore.getState().stagePreset(academyPreset.id);
      useSidraConfigStore.getState().confirmApplyPreset();
    });
    expect(useThemeStore.getState().appearance.presetId).toBe("sidra-midnight");
    expect(globalGraphInteractionStore.getState().layoutMode).toBe("org-chart");
    expect(
      useSchemaStore.getState().schema.properties.filter((p) => p.required).map((p) => p.key),
    ).toEqual(expect.arrayContaining(["academy_level", "lms_status", "prerequisites"]));
  });

  it("3. useGraphData filters semantic orphan nodes when topology.hideOrphanNodes is true", async () => {
    const linkedA: Node = {
      id: "n-a",
      name: "Note A",
      type: "file",
      parentId: null,
      depth: 0,
      content: "Relasi ke [[Note B]]",
      tags: [],
    };
    const linkedB: Node = {
      id: "n-b",
      name: "Note B",
      type: "file",
      parentId: null,
      depth: 0,
      content: "Terhubung balik",
      tags: [],
    };
    const isolated: Node = {
      id: "n-orphan",
      name: "Orphan Note",
      type: "file",
      parentId: null,
      depth: 0,
      content: "Sendirian tanpa tautan",
      tags: [],
    };
    useNodeStore.setState({ nodes: [linkedA, linkedB, isolated], selectedNode: null });

    let latestIds: string[] = [];
    function GraphDataProbe({ hideOrphans }: { hideOrphans: boolean }) {
      const data = useGraphData({
        ...defaultGraphConfig,
        topology: { ...defaultGraphConfig.topology, hideOrphanNodes: hideOrphans },
      });
      latestIds = data.nodes.map((n) => n.id);
      return <div data-ids={latestIds.join(",")} />;
    }

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    try {
      await act(async () => {
        root.render(<GraphDataProbe hideOrphans={false} />);
      });
      expect(latestIds).toEqual(["n-a", "n-b", "n-orphan"]);

      await act(async () => {
        root.render(<GraphDataProbe hideOrphans={true} />);
      });
      expect(latestIds).toEqual(["n-a", "n-b"]);
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("4. Creating a new note scopes real YAML frontmatter from active Preset template & required_yaml", async () => {
    act(() => {
      useSidraConfigStore.getState().stagePreset("core-atlas");
      useSidraConfigStore.getState().confirmApplyPreset();
    });

    const created = await addNodeAction("file", false);
    expect(created.content).toContain("template: argument-claim");
    expect(created.content).toContain("epistemic_status:");
    expect(created.content).toContain("claim_type:");
  });

  it("5. Visual 3-Way Diff accurately computes line deltas & YAML property diffs against baseline snapshot", async () => {
    const baseNode: Node = {
      id: "n-live",
      name: "000 tables & statistics",
      type: "file",
      parentId: null,
      depth: 0,
      content: "---\nepistemic_status: seedling\n---\n\n# Statistik Awal\nBaris 1",
      tags: [],
    };
    useNodeStore.setState({ nodes: [baseNode], selectedNode: baseNode });
    await useWorkspaceVcsStudioStore.getState().createSnapshot("baseline-v1", 1, "@jankiwe");

    const dirtyNode: Node = {
      ...baseNode,
      content:
        "---\nepistemic_status: evergreen\n---\n\n# Statistik Awal\nBaris 1\nBaris 2 tambahan",
    };
    const snapNodes = useWorkspaceVcsStudioStore.getState().latestSnapshotNodes;
    const diff = computeRealNodeDiff(dirtyNode, snapNodes);
    expect(diff.hasBaseline).toBe(true);
    expect(diff.hasChanges).toBe(true);
    expect(diff.yamlChanges).toEqual([
      { key: "epistemic_status", before: "seedling", after: "evergreen" },
    ]);
    expect(diff.structureDelta).toContain("+2 baris ditambah");
  });

  it("6. All 5 Ideal Working Vault Blueprints validate against Schema v4 & drive dynamic Academy DAG", () => {
    expect(IDEAL_WORKING_VAULT_BLUEPRINTS).toHaveLength(5);

    for (const bp of IDEAL_WORKING_VAULT_BLUEPRINTS) {
      const { config, nodes, links } = buildBlueprintVaultArtifacts(bp, "@jankiwe", `id-${bp.key}`);
      expect(config.meta.schema_version).toBe(4);
      const check = validateAppConfigJson(JSON.stringify(config, null, 2));
      expect(check.valid).toBe(true);
      expect(nodes.filter((n) => n.type === "file").length).toBeGreaterThanOrEqual(4);
      expect(links.length).toBeGreaterThan(0);

      if (bp.key === "sidra-academy-curriculum") {
        expect(nodes.filter((n) => n.type === "folder")).toHaveLength(7);
        expect(nodes.filter((n) => n.type === "file")).toHaveLength(26);
        const academy = deriveAcademyTreeFromNodes(nodes, config.study_rules);
        expect(academy.nodes).toHaveLength(26);
        expect(academy.nodes.filter((n) => n.level === "silabus")).toHaveLength(4);
        expect(academy.nodes.filter((n) => n.level === "rps")).toHaveLength(16);
        expect(academy.nodes.filter((n) => n.semester === 1 && n.courseCode !== "INTI")).toHaveLength(12);
        expect(academy.nodes.filter((n) => n.semester === 2)).toHaveLength(12);
        // Falsafah (0), Kurikulum (1), MK101 Silabus (2), MK101 RPS 01 (3) = mastered; MK101 RPS 02 (4) = available; MK101 RPS 03 (5) = locked
        expect(academy.statuses[academy.nodes[3].id]).toBe("mastered");
        expect(academy.statuses[academy.nodes[4].id]).toBe("available");
        expect(academy.statuses[academy.nodes[5].id]).toBe("locked");
      }
    }
  });

  it("7. ShareModal targets active open markdown tab instead of root folder nodes[0] and shows clean real state", async () => {
    const folderNode: Node = {
      id: "folder-root",
      name: "janki-journey",
      type: "folder",
      parentId: null,
      depth: 0,
      content: "",
      tags: [],
    };
    const fileNode: Node = {
      id: "note-stats",
      name: "000 tables & statistics",
      type: "file",
      parentId: "folder-root",
      depth: 1,
      content: "# 000 tables & statistics\n\nTabel statistik",
      tags: [],
    };

    act(() => {
      useVaultStore.setState({ currentVaultId: "vault-dubdub", saveStatus: "idle" });
      useNodeStore.setState({ nodes: [folderNode, fileNode], selectedNode: null });
      useWorkspaceStore.getState().openFile(fileNode.id, fileNode.name, "new-tab");
      useUIStore.getState().openShareDrawer({ tab: "publish", scope: "node" });
      useSidraConfigStore.getState().patchPublishing({ visibility: "public_listed" });
    });

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    try {
      await act(async () => {
        root.render(<ShareModal />);
      });

      const bodyText = document.body.textContent ?? "";
      const urlInput = document.body.querySelector<HTMLInputElement>('input[aria-label="Published public URL"]');
      expect(urlInput?.value).toContain("000-tables-statistics");
      expect(urlInput?.value).not.toContain("janki-journey");
      expect(bodyText).not.toContain("v2.1.0-release-audit");
      expect(bodyText).not.toContain("@dr.aras.wicaksono");
      expect(bodyText).not.toContain("@hendra.wijaya");
      expect(bodyText).not.toContain("@nadia.putri");
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("8. 4-Scope persistence keeps Scope A user preferences intact while persisting Scope B Studio preset across vault switches", async () => {
    useUserPreferencesStore.getState().patchAppearance({ theme: "nord-scholar" });
    useUserPreferencesStore.getState().setLocale("id");
    await useUserPreferencesStore.getState().flush();

    const vaultId = "vault-studio-persist";
    await unifiedConfigEngine.hydrateVault(vaultId, "Studio Persist Vault");
    act(() => {
      useSidraConfigStore.getState().stagePreset("core-studio");
      useSidraConfigStore.getState().confirmApplyPreset();
    });
    await unifiedConfigEngine.flush();

    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe("nord-scholar");
    expect(useUserPreferencesStore.getState().preferences.locale).toBe("id");
    expect(useThemeStore.getState().appearance.presetId).toBe("nord-scholar");
    expect(document.documentElement.getAttribute("data-theme")).toBe("nord-scholar");

    await unifiedConfigEngine.hydrateVault("vault-secondary", "Secondary Vault");
    await unifiedConfigEngine.hydrateVault(vaultId, "Studio Persist Vault");

    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe("nord-scholar");
    expect(useUserPreferencesStore.getState().preferences.locale).toBe("id");
    expect(useThemeStore.getState().appearance.presetId).toBe("nord-scholar");
    expect(document.documentElement.getAttribute("data-theme")).toBe("nord-scholar");
    expect(useSchemaStore.getState().schema.strictMode).toBe(true);
    expect(useGraphStore.getState().config.links.branchLineStyle).toBe("orthogonal");
    expect(globalGraphInteractionStore.getState().layoutMode).toBe("timeline");
  });

  it("9. isMissingColumnOrSchemaError identifies PostgREST/Postgres schema mismatches without masking RLS errors", () => {
    expect(isMissingColumnOrSchemaError({ code: "PGRST204", message: "Missing column" })).toBe(true);
    expect(isMissingColumnOrSchemaError({ code: "PGRST205", message: "Missing table" })).toBe(true);
    expect(isMissingColumnOrSchemaError({ code: "42703", message: "undefined column" })).toBe(true);
    expect(
      isMissingColumnOrSchemaError({
        message: "Could not find the 'visibility' column of 'user_vaults' in the schema cache",
      }),
    ).toBe(true);
    expect(isMissingColumnOrSchemaError({ code: "42501", message: "new row violates row-level security policy" })).toBe(false);
    expect(isMissingColumnOrSchemaError(null)).toBe(false);
  });

  it("10. Enforces 3-mode LMS sequential conditioning (full_guided_gate, soft_preview, strict_click_block) & deterministic layout across 2-semester RPS flow", async () => {
    expect(mapSolverToLayoutMode("freeform", "mindmap")).toBe("mindmap");
    expect(mapSolverToLayoutMode("academy", "skill-tree")).toBe("org-chart");

    const bp = IDEAL_WORKING_VAULT_BLUEPRINTS.find((b) => b.key === "sidra-academy-curriculum")!;
    const { nodes } = buildBlueprintVaultArtifacts(bp, "@jankiwe", "vault-aca-2sem");
    act(() => {
      useNodeStore.setState({ nodes, selectedNode: null });
      useAcademyTreeStore.getState().syncFromVaultNodes(nodes);
    });

    const treeNodes = useAcademyTreeStore.getState().nodes;
    const rps02 = treeNodes[4]; // MK101 RPS 02 (available)
    const rps03 = treeNodes[5]; // MK101 RPS 03 (locked, requires RPS 02)

    expect(rps02.code).toContain("MK101 · RPS 02");
    expect(rps03.code).toContain("MK101 · RPS 03");

    // Mode 1: full_guided_gate (default)
    const gateEval = useAcademyTreeStore.getState().evaluateNodeAccess(rps03.id);
    expect(gateEval.mode).toBe("full_guided_gate");
    expect(gateEval.allowed).toBe(true);
    expect(gateEval.sealedByGate).toBe(true);
    expect(gateEval.blockingNode?.id).toBe(rps02.id);

    // Mode 2: soft_preview
    act(() => {
      useSidraConfigStore.getState().patchAcademy({ conditioning_mode: "soft_preview" });
    });
    const softEval = useAcademyTreeStore.getState().evaluateNodeAccess(rps03.id);
    expect(softEval.mode).toBe("soft_preview");
    expect(softEval.allowed).toBe(true);
    expect(softEval.sealedByGate).toBe(false);
    expect(softEval.readOnlyPreview).toBe(true);

    // Mode 3: strict_click_block
    act(() => {
      useSidraConfigStore.getState().patchAcademy({ conditioning_mode: "strict_click_block" });
    });
    const strictEval = useAcademyTreeStore.getState().evaluateNodeAccess(rps03.id);
    expect(strictEval.mode).toBe("strict_click_block");
    expect(strictEval.allowed).toBe(false);

    // Render gate card in full_guided_gate, then complete RPS 02 and verify RPS 03 unlocks & opens
    act(() => {
      useSidraConfigStore.getState().patchAcademy({ conditioning_mode: "full_guided_gate" });
    });

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    try {
      await act(async () => {
        root.render(<AcademyEditorStudyDock nodeId={rps03.id} position="gate" />);
      });
      expect(host.querySelector('[data-testid="academy-prerequisite-gate"]')).not.toBeNull();

      act(() => {
        const res = useAcademyTreeStore.getState().completeAndAdvanceToNext(rps02.id, 0);
        expect(res.passed).toBe(true);
        expect(res.nextNodeId).toBe(rps03.id);
      });

      expect(useAcademyTreeStore.getState().statuses[rps02.id]).toBe("mastered");
      expect(useAcademyTreeStore.getState().statuses[rps03.id]).toBe("available");
      expect(useNodeStore.getState().selectedNode?.id).toBe(rps03.id);
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("12. IDEAL_WORKING_VAULT_META matches IDEAL_WORKING_VAULT_BLUEPRINTS 1:1 on key, name, primaryMode, and defaultSolver", () => {
    expect(IDEAL_WORKING_VAULT_META).toHaveLength(IDEAL_WORKING_VAULT_BLUEPRINTS.length);
    const metaSummaries = IDEAL_WORKING_VAULT_META.map((m) => ({
      key: m.key,
      name: m.name,
      primaryMode: m.primaryMode,
      defaultSolver: m.defaultSolver,
    }));
    const blueprintSummaries = IDEAL_WORKING_VAULT_BLUEPRINTS.map((bp) => ({
      key: bp.key,
      name: bp.name,
      primaryMode: bp.primaryMode,
      defaultSolver: bp.defaultSolver,
    }));
    expect(metaSummaries).toEqual(blueprintSummaries);
  });
});
