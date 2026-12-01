/**
 * Open (or focus) the unified Canvas View or Explorer Views tab (`ADR-0025`).
 * Opening a view stores initial volatile tab state in `.sidra/workspace-state.json`
 * and never dirties `.sidra/config.json`.
 */
import { commandRegistry } from "@/domains/workspace/shared/api/CommandRegistry";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import type { DeepExplorerViewKind } from "@/domains/settings/shared/utils/sidraConfigV4.schema";

export function openCanvasView(canvasMode: "graph" | "mindmap" = "graph") {
  useWorkspaceStore.getState().openView({
    type: "canvas",
    title: canvasMode === "mindmap" ? "Canvas (Mindmap)" : "Canvas View",
    canvasMode,
  });
}

export function openGraphCanvas(canvasMode: "graph" | "mindmap") {
  openCanvasView(canvasMode);
}

export function openExplorerView(initialView?: DeepExplorerViewKind) {
  useWorkspaceStore.getState().openView({
    type: "explorer",
    title: "Explorer Views",
    explorerState: initialView ? { activeView: initialView } : undefined,
  });
}

export function openDeepExplorerTab(defaultView?: DeepExplorerViewKind) {
  openExplorerView(defaultView);
}

commandRegistry.registerMany([
  {
    id: "graph:open-canvas",
    name: "Open Canvas View",
    section: "Graph",
    hotkey: "Mod-Shift-G",
    run: () => openCanvasView("graph"),
  },
  {
    id: "graph:open-mindmap",
    name: "Open Canvas (Mindmap Solver)",
    section: "Graph",
    hotkey: "Mod-Shift-M",
    run: () => openCanvasView("mindmap"),
  },
  {
    id: "graph:open-explorer",
    name: "Open Explorer Views (Table · Cards · Tree)",
    section: "Graph",
    hotkey: "Mod-Shift-E",
    run: () => openExplorerView(),
  },
]);
