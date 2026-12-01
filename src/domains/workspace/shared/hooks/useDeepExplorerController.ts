import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useNodeStore, useUIStore } from "@/global/stores";
import { parseFrontmatter, writeFrontmatter } from "@/domains/editor/shared/utils/frontmatterField";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type {
  DeepExplorerViewKind,
  GraphSolverKind,
  PortfolioStudyStage,
  ReorganizeBy,
  RestructureMode,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { openCanvasView, openExplorerView } from "@/domains/workspace/shared/api/graphCanvasCommands";
import { commitNodesAction, updateNodeAction } from "@/domains/workspace/shared/api/workspaceActions";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import {
  buildDeepExplorerItems,
  buildDeterministicDiagramLayout,
  filterDeepExplorerItems,
  groupDeepExplorerItems,
  type DeepExplorerItem,
} from "@/domains/workspace/shared/utils/deepExplorerTypes";
import { buildPhysicalRefactorPlan } from "@/domains/workspace/shared/utils/physicalRefactorEngine";
import type { VolatileExplorerTabState } from "@/domains/workspace/shared/utils/workspace.types";

const EPISTEMIC_CYCLE: readonly PortfolioStudyStage[] = [
  "seedling",
  "budding",
  "evergreen",
  "published",
  "mastered",
];

export interface UseDeepExplorerControllerOptions {
  surface?: "workspace_tab" | "settings_inline";
  leafId?: string;
}

export function useDeepExplorerController(options?: UseDeepExplorerControllerOptions) {
  const surface = options?.surface ?? "workspace_tab";
  const nodes = useNodeStore((s) => s.nodes);
  const setSelectedNode = useNodeStore((s) => s.setSelectedNode);

  const deepExplorer = useSidraConfigStore((s) => s.config.deep_explorer);
  const publishing = useSidraConfigStore((s) => s.config.publishing);
  const visualEngine = useSidraConfigStore((s) => s.config.visual_engine);
  const academyEnabled = useSidraConfigStore((s) => s.config.academy.enabled);
  const patchDeepExplorer = useSidraConfigStore((s) => s.patchDeepExplorer);
  const patchVisualEngine = useSidraConfigStore((s) => s.patchVisualEngine);

  const activeLeaf = useWorkspaceStore((s) =>
    options?.leafId ? s.findLeafById(options.leafId) : s.getActiveLeaf(),
  );
  const patchLeafExplorerState = useWorkspaceStore((s) => s.patchLeafExplorerState);

  const [query, setQuery] = useState("");
  const [showAcademyTree, setShowAcademyTree] = useState(false);
  const [pendingPhysicalSyncConfirm, setPendingPhysicalSyncConfirm] = useState(false);
  const [localVolatile, setLocalVolatile] = useState<VolatileExplorerTabState>({});

  const leafExplorerState =
    surface === "workspace_tab" ? (activeLeaf?.view.explorerState ?? localVolatile) : undefined;

  const effectiveConfig = useMemo(
    () => ({
      default_view: (leafExplorerState?.activeView ?? deepExplorer.default_view) as DeepExplorerViewKind,
      reorganize_by: (leafExplorerState?.reorganizeBy ?? deepExplorer.reorganize_by) as ReorganizeBy,
      restructure_mode: (leafExplorerState?.restructureMode ?? deepExplorer.restructure_mode) as RestructureMode,
      default_depth: leafExplorerState?.maxDepth ?? deepExplorer.default_depth,
      branch_filter: leafExplorerState?.branchFilter ?? deepExplorer.branch_filter,
      show_orphans: leafExplorerState?.showOrphans ?? deepExplorer.show_orphans,
    }),
    [deepExplorer, leafExplorerState],
  );

  const diagramSolver: GraphSolverKind =
    (leafExplorerState?.diagramSolver as GraphSolverKind | undefined) ??
    visualEngine.deterministic_solvers.default_solver;

  const updateVolatileOrConfig = useCallback(
    (patch: Partial<VolatileExplorerTabState>) => {
      if (surface === "settings_inline") {
        if (patch.activeView !== undefined) patchDeepExplorer({ default_view: patch.activeView });
        if (patch.reorganizeBy !== undefined) patchDeepExplorer({ reorganize_by: patch.reorganizeBy });
        if (patch.restructureMode !== undefined) patchDeepExplorer({ restructure_mode: patch.restructureMode });
        if (patch.maxDepth !== undefined) patchDeepExplorer({ default_depth: patch.maxDepth });
        if (patch.branchFilter !== undefined) patchDeepExplorer({ branch_filter: patch.branchFilter });
        if (patch.showOrphans !== undefined) patchDeepExplorer({ show_orphans: patch.showOrphans });
        if (patch.diagramSolver !== undefined) {
          patchVisualEngine({
            deterministic_solvers: {
              ...visualEngine.deterministic_solvers,
              default_solver: patch.diagramSolver,
            },
          });
        }
        return;
      }

      setLocalVolatile((prev) => ({ ...prev, ...patch }));
      const targetLeafId = options?.leafId ?? useWorkspaceStore.getState().getActiveLeaf()?.id;
      if (targetLeafId) {
        patchLeafExplorerState(targetLeafId, patch);
      }
    },
    [
      options?.leafId,
      patchDeepExplorer,
      patchLeafExplorerState,
      patchVisualEngine,
      surface,
      visualEngine.deterministic_solvers,
    ],
  );

  const saveAsVaultDefault = useCallback(() => {
    patchDeepExplorer({
      default_view: effectiveConfig.default_view,
      reorganize_by: effectiveConfig.reorganize_by,
      restructure_mode: effectiveConfig.restructure_mode,
      default_depth: effectiveConfig.default_depth,
      branch_filter: effectiveConfig.branch_filter,
      show_orphans: effectiveConfig.show_orphans,
    });
    patchVisualEngine({
      deterministic_solvers: {
        ...visualEngine.deterministic_solvers,
        default_solver: diagramSolver,
      },
    });
    toast.success("Konfigurasi Explorer disimpan sebagai Default Vault (.sidra/config.json).");
  }, [diagramSolver, effectiveConfig, patchDeepExplorer, patchVisualEngine, visualEngine.deterministic_solvers]);

  const allItems = useMemo(
    () => buildDeepExplorerItems(nodes, publishing.node_overrides, publishing.visibility),
    [nodes, publishing.node_overrides, publishing.visibility],
  );

  const branchOptions = useMemo(() => {
    const branches = new Set<string>(["all"]);
    for (const item of allItems) branches.add(item.folderPath);
    return Array.from(branches);
  }, [allItems]);

  const filteredItems = useMemo(
    () =>
      filterDeepExplorerItems(allItems, {
        query,
        maxDepth: effectiveConfig.default_depth,
        branchFilter: effectiveConfig.branch_filter,
        showOrphans: effectiveConfig.show_orphans,
      }),
    [
      allItems,
      effectiveConfig.branch_filter,
      effectiveConfig.default_depth,
      effectiveConfig.show_orphans,
      query,
    ],
  );

  const groupedItems = useMemo(
    () => groupDeepExplorerItems(filteredItems, effectiveConfig.reorganize_by),
    [filteredItems, effectiveConfig.reorganize_by],
  );

  const diagramLayout = useMemo(
    () => buildDeterministicDiagramLayout(filteredItems, diagramSolver),
    [filteredItems, diagramSolver],
  );

  const physicalRefactorPlan = useMemo(
    () => buildPhysicalRefactorPlan(nodes, filteredItems, effectiveConfig.reorganize_by),
    [effectiveConfig.reorganize_by, filteredItems, nodes],
  );

  const setLens = useCallback(
    (default_view: DeepExplorerViewKind) => {
      setShowAcademyTree(false);
      updateVolatileOrConfig({ activeView: default_view });
    },
    [updateVolatileOrConfig],
  );

  const openAcademyTree = useCallback(() => {
    setShowAcademyTree(true);
  }, []);

  const setReorganizeBy = useCallback(
    (reorganize_by: ReorganizeBy) => {
      updateVolatileOrConfig({ reorganizeBy: reorganize_by });
    },
    [updateVolatileOrConfig],
  );

  const setRestructureMode = useCallback(
    (restructure_mode: RestructureMode) => {
      setPendingPhysicalSyncConfirm(false);
      updateVolatileOrConfig({ restructureMode: restructure_mode });
    },
    [updateVolatileOrConfig],
  );

  const setMaxDepth = useCallback(
    (default_depth: number) => {
      updateVolatileOrConfig({ maxDepth: default_depth });
    },
    [updateVolatileOrConfig],
  );

  const setBranchFilter = useCallback(
    (branch_filter: string) => {
      updateVolatileOrConfig({ branchFilter: branch_filter });
    },
    [updateVolatileOrConfig],
  );

  const setShowOrphans = useCallback(
    (show_orphans: boolean) => {
      updateVolatileOrConfig({ showOrphans: show_orphans });
    },
    [updateVolatileOrConfig],
  );

  const setDiagramSolver = useCallback(
    (default_solver: GraphSolverKind) => {
      updateVolatileOrConfig({ diagramSolver: default_solver });
    },
    [updateVolatileOrConfig],
  );

  const cycleItemEpistemicStatus = useCallback(
    async (item: DeepExplorerItem) => {
      const idx = EPISTEMIC_CYCLE.indexOf(item.epistemicStatus);
      const nextStage = EPISTEMIC_CYCLE[(idx + 1) % EPISTEMIC_CYCLE.length] ?? "seedling";
      const parsed = parseFrontmatter(item.rawNode.content ?? "");
      const hasKey = parsed.properties.some((p) => p.key.toLowerCase() === "epistemic_status");
      const nextProps = hasKey
        ? parsed.properties.map((p) =>
            p.key.toLowerCase() === "epistemic_status" ? { ...p, value: nextStage } : p,
          )
        : [...parsed.properties, { key: "epistemic_status", type: "select" as const, value: nextStage }];
      const nextContent = writeFrontmatter(item.rawNode.content ?? "", nextProps);
      await updateNodeAction({
        ...item.rawNode,
        content: nextContent,
      });
    },
    [],
  );

  const requestApplyRestructure = useCallback(() => {
    if (effectiveConfig.restructure_mode === "virtual_grouping") {
      toast.info(
        `Virtual Grouping (${effectiveConfig.reorganize_by}) aktif — folder & berkas .md fisik tetap utuh.`,
      );
      return;
    }
    setPendingPhysicalSyncConfirm(true);
  }, [effectiveConfig.reorganize_by, effectiveConfig.restructure_mode]);

  const cancelPhysicalSync = useCallback(() => {
    setPendingPhysicalSyncConfirm(false);
  }, []);

  const confirmPhysicalSync = useCallback(async () => {
    await commitNodesAction(physicalRefactorPlan.nextNodes);
    setPendingPhysicalSyncConfirm(false);
    toast.success(
      `Physical Refactoring selesai: ${physicalRefactorPlan.movedNotesCount} catatan dipindahkan ke folder grup (${physicalRefactorPlan.rewrittenLinksTotal} wikilink diperbarui).`,
    );
  }, [physicalRefactorPlan]);

  const openNodeInWorkspace = useCallback(
    (item: DeepExplorerItem) => {
      setSelectedNode(item.rawNode);
      useWorkspaceStore.getState().openView({
        type: "markdown",
        nodeId: item.id,
        title: item.name,
      });
    },
    [setSelectedNode],
  );

  const openInWorkspaceTab = useCallback(() => {
    openExplorerView(effectiveConfig.default_view);
  }, [effectiveConfig.default_view]);

  const openInCanvas2D = useCallback(
    (mode: "graph" | "mindmap" = "graph") => {
      openCanvasView(mode);
    },
    [],
  );

  const openDeepExplorerSettings = useCallback(() => {
    useWorkspaceStore.getState().openView({
      type: "settings",
      title: "Workspace Settings",
      settingsSection: "vault_canvas_views",
    });
    useUIStore.getState().setRightSidebarOpen(true);
  }, []);

  return {
    config: effectiveConfig,
    academyEnabled,
    query,
    setQuery,
    showAcademyTree,
    pendingPhysicalSyncConfirm,
    physicalRefactorPlan,
    branchOptions,
    allCount: allItems.length,
    filteredItems,
    groupedItems,
    diagramSolver,
    diagramLayout,
    setLens,
    openAcademyTree,
    setReorganizeBy,
    setRestructureMode,
    setMaxDepth,
    setBranchFilter,
    setShowOrphans,
    setDiagramSolver,
    saveAsVaultDefault,
    cycleItemEpistemicStatus,
    requestApplyRestructure,
    cancelPhysicalSync,
    confirmPhysicalSync,
    openNodeInWorkspace,
    openInWorkspaceTab,
    openInCanvas2D,
    openDeepExplorerSettings,
  };
}
