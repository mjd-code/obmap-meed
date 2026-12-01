/**
 * Graph interaction state.
 *
 * Graph *content* stays in the vault session; this store only holds view state
 * (layout mode, collapse set, selection, hover, focus, transition status).
 *
 * Each graph leaf (tab) owns its own instance of this store through
 * `GraphInteractionProvider`, so several graph views can run side by side with
 * different layouts, filters and collapse sets. A global instance remains as
 * the app-wide default (used by settings panels and by any consumer rendered
 * outside a graph leaf); new leaves start from those defaults.
 */

import { createContext, createElement, useContext, useMemo, useRef, type ReactNode } from 'react';
import { createStore, useStore, type StateCreator, type StoreApi } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  canvasModeOf,
  GRAPH_LAYOUT_MODES,
  MINDMAP_LAYOUT_MODES,
  type BoundaryGroup,
  type CanvasMode,
  type GraphLayoutMode,
  type LayoutMode,
  type ManualNodeOffset,
  type MindmapLayoutMode,
  type MindmapOrientation,
  type NodeStyleOverride,
  type RelationshipEdge,
  type SummaryGroup,
  type TimelineStructure,
} from '@/domains/graph/shared/utils/graph.types';

export type TransitionStatus = 'idle' | 'animating';
export type HighlightMode = 'off' | 'pathway';
export type LayoutArrangement = 'auto' | 'custom';


/** Legacy persisted names from the worker engine. */
const LEGACY_MODES: Record<string, LayoutMode> = {
  force: 'free-force',
  tree: 'mindmap',
  mindmap: 'mindmap',
  timeline: 'timeline',
  fishbone: 'fishbone',
  'free-force': 'free-force',
  ...Object.fromEntries([...GRAPH_LAYOUT_MODES, ...MINDMAP_LAYOUT_MODES].map((m) => [m, m])),
};

export const normalizeLayoutMode = (value: unknown): LayoutMode =>
  LEGACY_MODES[String(value)] ?? 'mindmap';

export interface GraphInteractionState {
  layoutMode: LayoutMode;
  canvasMode: CanvasMode;
  lastGraphLayout: GraphLayoutMode;
  layoutArrangement: LayoutArrangement; 
  lastMindmapLayout: MindmapLayoutMode;
  orientation: MindmapOrientation;
  highlightMode: HighlightMode;
  collapsedIds: string[];
  selectedId: string | null;
  hoveredId: string | null;
  focusedRootId: string | null;
  transitionStatus: TransitionStatus;
  simulationCommand: { type: 'reheat' | 'stop'; nonce: number } | null;
  timelineStructure: TimelineStructure;
  subtreeLayoutOverrides: Record<string, MindmapLayoutMode>;
  branchColorOverrides: Record<string, string>;
  nodeStyleOverrides: Record<string, NodeStyleOverride>;
  boundaries: BoundaryGroup[];
  summaries: SummaryGroup[];
  relationships: RelationshipEdge[];
  manualNodeOffsets: Record<string, ManualNodeOffset>;
  showMindmapRelationships: boolean;

  setSubtreeLayoutOverride: (nodeId: string, layout: MindmapLayoutMode | null) => void;
  setBranchColorOverride: (nodeId: string, color: string | null) => void;
  setNodeStyleOverride: (nodeId: string, override: NodeStyleOverride | null) => void;
  promoteColorToBranch: (branchRootId: string, color: string) => void;
  upsertBoundary: (boundary: BoundaryGroup) => void;
  removeBoundary: (id: string) => void;
  upsertSummary: (summary: SummaryGroup) => void;
  removeSummary: (id: string) => void;
  upsertRelationship: (edge: RelationshipEdge) => void;
  removeRelationship: (id: string) => void;
  setShowMindmapRelationships: (show: boolean) => void;
  setManualNodeOffset: (nodeId: string, offset: ManualNodeOffset | null) => void;
  tidyUpLayout: () => void;
  clearSubtreeOverrides: () => void;

  isTimeLapseActive: boolean;
  timeLapseStep: number;
  timeLapseTotal: number;

  startTimeLapse: () => void;
  stopTimeLapse: () => void;
  toggleTimeLapse: () => void;
  setTimeLapseProgress: (step: number, total: number) => void;


  setLayoutMode: (mode: LayoutMode) => void;
  /** Switch family; restores the last layout used in that family. */
  setLayoutArrangement: (arrangement: LayoutArrangement) => void; 
  setCanvasMode: (mode: CanvasMode) => void;
  setOrientation: (orientation: MindmapOrientation) => void;
  setHighlightMode: (mode: HighlightMode) => void;
  toggleCollapsed: (id: string) => void;
  setCollapsed: (ids: string[]) => void;
  expandAll: () => void;
  setSelected: (id: string | null) => void;
  setHovered: (id: string | null) => void;
  setFocusedRoot: (id: string | null) => void;
  setTransitionStatus: (status: TransitionStatus) => void;
  requestReheat: () => void;
  requestStop: () => void;
}

const layoutPatch = (layoutMode: LayoutMode): Partial<GraphInteractionState> => {
  const canvasMode = canvasModeOf(layoutMode);
  return canvasMode === 'graph'
    ? { layoutMode, canvasMode, lastGraphLayout: layoutMode as GraphLayoutMode }
    : { layoutMode, canvasMode, lastMindmapLayout: layoutMode as MindmapLayoutMode };
};

const upsertById = <T extends { id: string }>(items: T[], nextItem: T): T[] => {
  const idx = items.findIndex((item) => item.id === nextItem.id);
  if (idx === -1) return [...items, nextItem];
  const copy = [...items];
  copy[idx] = nextItem;
  return copy;
};

const removeById = <T extends { id: string }>(items: T[], id: string): T[] =>
  items.filter((item) => item.id !== id);

const creator: StateCreator<GraphInteractionState> = (set) => ({
  layoutMode: 'mindmap',
  canvasMode: 'mindmap',
  layoutArrangement: 'auto',
  lastGraphLayout: 'free-force',
  lastMindmapLayout: 'mindmap',
  orientation: 'balanced',
  highlightMode: 'pathway',
  collapsedIds: [],
  selectedId: null,
  hoveredId: null,
  focusedRootId: null,
  transitionStatus: 'idle',
  simulationCommand: null,
  timelineStructure: 'off-axis',
  subtreeLayoutOverrides: {},
  branchColorOverrides: {},
  nodeStyleOverrides: {},
  boundaries: [],
  summaries: [],
  relationships: [],
  manualNodeOffsets: {},
  showMindmapRelationships: true,

    isTimeLapseActive: false,
  timeLapseStep: 0,
  timeLapseTotal: 0,

  startTimeLapse: () => set({ isTimeLapseActive: true, timeLapseStep: 0 }),
  stopTimeLapse: () => set({ isTimeLapseActive: false, timeLapseStep: 0 }),
  toggleTimeLapse: () =>
    set((s) => ({ isTimeLapseActive: !s.isTimeLapseActive, timeLapseStep: 0 })),
  setTimeLapseProgress: (step, total) =>
    set({ timeLapseStep: step, timeLapseTotal: total }),

  setSubtreeLayoutOverride: (nodeId, layout) =>
    set((state) => {
      const next = { ...state.subtreeLayoutOverrides };
      if (!layout) delete next[nodeId];
      else next[nodeId] = layout;
      return { subtreeLayoutOverrides: next };
    }),

  setBranchColorOverride: (nodeId, color) =>
    set((state) => {
      const next = { ...state.branchColorOverrides };
      if (!color) delete next[nodeId];
      else next[nodeId] = color;
      return { branchColorOverrides: next };
    }),

  setNodeStyleOverride: (nodeId, override) =>
    set((state) => {
      const next = { ...state.nodeStyleOverrides };
      if (!override || Object.keys(override).length === 0) {
        delete next[nodeId];
      } else {
        next[nodeId] = { ...(next[nodeId] ?? {}), ...override };
      }
      return { nodeStyleOverrides: next };
    }),

  promoteColorToBranch: (branchRootId, color) =>
    set((state) => {
      const nextBranch = { ...state.branchColorOverrides, [branchRootId]: color };
      const nextNode = { ...state.nodeStyleOverrides };
      if (nextNode[branchRootId]) {
        const { fillColor: _f, borderColor: _b, textColor: _t, lineColor: _l, ...rest } =
          nextNode[branchRootId];
        if (Object.keys(rest).length === 0) delete nextNode[branchRootId];
        else nextNode[branchRootId] = rest;
      }
      return { branchColorOverrides: nextBranch, nodeStyleOverrides: nextNode };
    }),

  upsertBoundary: (boundary) =>
    set((state) => ({ boundaries: upsertById(state.boundaries, boundary) })),
  removeBoundary: (id) =>
    set((state) => ({ boundaries: removeById(state.boundaries, id) })),

  upsertSummary: (summary) =>
    set((state) => ({ summaries: upsertById(state.summaries, summary) })),
  removeSummary: (id) =>
    set((state) => ({ summaries: removeById(state.summaries, id) })),

  upsertRelationship: (edge) =>
    set((state) => ({ relationships: upsertById(state.relationships, edge) })),
  removeRelationship: (id) =>
    set((state) => ({ relationships: removeById(state.relationships, id) })),

  setShowMindmapRelationships: (showMindmapRelationships) => set({ showMindmapRelationships }),

  setManualNodeOffset: (nodeId, offset) =>
    set((state) => {
      const next = { ...state.manualNodeOffsets };
      if (!offset || (offset.dx === 0 && offset.dy === 0)) {
        delete next[nodeId];
      } else {
        next[nodeId] = offset;
      }
      return { manualNodeOffsets: next };
    }),

  tidyUpLayout: () => set({ manualNodeOffsets: {}, layoutArrangement: 'auto' }),

  clearSubtreeOverrides: () =>
    set({
      subtreeLayoutOverrides: {},
      branchColorOverrides: {},
      nodeStyleOverrides: {},
      boundaries: [],
      summaries: [],
      relationships: [],
      manualNodeOffsets: {},
    }),


  setLayoutMode: (value) => set(layoutPatch(normalizeLayoutMode(value))),
  setCanvasMode: (canvasMode) =>
    set((state) =>
      state.canvasMode === canvasMode
        ? {}
        : layoutPatch(canvasMode === 'graph' ? state.lastGraphLayout : state.lastMindmapLayout)
    ),
  setLayoutArrangement: (layoutArrangement) => set({ layoutArrangement }),
  setOrientation: (orientation) => set({ orientation }),
  setHighlightMode: (highlightMode) => set({ highlightMode }),
  toggleCollapsed: (id) =>
    set((state) => ({
      collapsedIds: state.collapsedIds.includes(id)
        ? state.collapsedIds.filter((item) => item !== id)
        : [...state.collapsedIds, id],
    })),
  setCollapsed: (collapsedIds) => set({ collapsedIds }),
  expandAll: () => set({ collapsedIds: [] }),
  setSelected: (selectedId) => set({ selectedId }),
  setHovered: (hoveredId) => set({ hoveredId }),
  setFocusedRoot: (focusedRootId) => set({ focusedRootId }),
  setTransitionStatus: (transitionStatus) => set({ transitionStatus }),
  requestReheat: () => set({ simulationCommand: { type: 'reheat', nonce: Date.now() } }),
  requestStop: () => set({ simulationCommand: { type: 'stop', nonce: Date.now() } }),
});

/** App-wide defaults; persisted. */
export const globalGraphInteractionStore = createStore<GraphInteractionState>()(
  persist(creator, {
    name: 'graph-interaction-storage',
    version: 2,
    partialize: (state) => ({
      layoutMode: state.layoutMode,
      canvasMode: state.canvasMode,
      lastGraphLayout: state.lastGraphLayout,
      lastMindmapLayout: state.lastMindmapLayout,
      orientation: state.orientation,
      highlightMode: state.highlightMode,
      collapsedIds: state.collapsedIds,
      showMindmapRelationships: state.showMindmapRelationships,
    }) as GraphInteractionState,
    migrate: (persisted) => {
      const state = (persisted ?? {}) as Partial<GraphInteractionState>;
      const layoutMode = normalizeLayoutMode(state.layoutMode);
      const canvasMode = canvasModeOf(layoutMode);
      return {
        layoutMode,
        canvasMode,
        lastGraphLayout:
          state.lastGraphLayout ?? (canvasMode === 'graph' ? layoutMode : 'free-force'),
        lastMindmapLayout:
          state.lastMindmapLayout ?? (canvasMode === 'mindmap' ? layoutMode : 'mindmap'),
        orientation: state.orientation ?? 'balanced',
        highlightMode: state.highlightMode ?? 'pathway',
        collapsedIds: state.collapsedIds ?? [],
        showMindmapRelationships: state.showMindmapRelationships ?? true,
      } as GraphInteractionState;
    },
  })
);

const BRIDGED_INTERACTION_KEYS = [
  'layoutMode',
  'canvasMode',
  'lastGraphLayout',
  'lastMindmapLayout',
  'orientation',
  'highlightMode',
  'layoutArrangement',
  'showMindmapRelationships',
  'isTimeLapseActive',
  'timeLapseStep',
  'timeLapseTotal',
] as const;

let isBridgingInteraction = false;

function extractChangedBridgePatch(
  next: GraphInteractionState,
  prev: GraphInteractionState,
  target: GraphInteractionState,
): Partial<GraphInteractionState> | null {
  const patch: Partial<Record<(typeof BRIDGED_INTERACTION_KEYS)[number], unknown>> = {};
  let hasChange = false;
  for (const key of BRIDGED_INTERACTION_KEYS) {
    if (next[key] !== prev[key] && next[key] !== target[key]) {
      patch[key] = next[key];
      hasChange = true;
    }
  }
  if (patch.layoutMode) {
    const derivedCanvasMode = canvasModeOf(patch.layoutMode as LayoutMode);
    if (target.canvasMode !== derivedCanvasMode) {
      patch.canvasMode = derivedCanvasMode;
    }
  }
  return hasChange ? (patch as Partial<GraphInteractionState>) : null;
}

const leafStoreRegistry = new Map<string, StoreApi<GraphInteractionState>>();
const leafStoreUnsubscribes = new Map<string, () => void>();

// Broadcast perubahan dari global store (mis. Settings / StatusBar) ke seluruh tab leaf aktif
globalGraphInteractionStore.subscribe((next, prev) => {
  if (isBridgingInteraction) return;
  isBridgingInteraction = true;
  try {
    for (const leafStore of leafStoreRegistry.values()) {
      const patch = extractChangedBridgePatch(next, prev, leafStore.getState());
      if (patch) leafStore.setState(patch);
    }
  } finally {
    isBridgingInteraction = false;
  }
});

/** A fresh, leaf-scoped instance seeded from the app-wide defaults. */
export const createGraphInteractionStore = (
  initialLayout?: LayoutMode
): StoreApi<GraphInteractionState> => {
  const store = createStore<GraphInteractionState>()(creator);
  const defaults = globalGraphInteractionStore.getState();
  const activeLayout = initialLayout ?? defaults.layoutMode;
  store.setState({
    layoutMode: activeLayout,
    canvasMode: canvasModeOf(activeLayout),
    lastGraphLayout: defaults.lastGraphLayout ?? 'free-force',
    lastMindmapLayout: defaults.lastMindmapLayout ?? 'mindmap',
    orientation: defaults.orientation,
    highlightMode: defaults.highlightMode,
    layoutArrangement: defaults.layoutArrangement,
    showMindmapRelationships: defaults.showMindmapRelationships,
  });
  return store;
};

const GraphInteractionContext = createContext<StoreApi<GraphInteractionState> | null>(null);

export function GraphInteractionProvider({
  store,
  children,
}: {
  store: StoreApi<GraphInteractionState>;
  children: ReactNode;
}) {
  return createElement(GraphInteractionContext.Provider, { value: store }, children);
}

/** Creates (and memoises) one store per graph leaf id. */
export function getOrCreateLeafInteractionStore(
  leafId: string,
  initialLayout?: LayoutMode
): StoreApi<GraphInteractionState> {
  let store = leafStoreRegistry.get(leafId);
  if (!store) {
    store = createGraphInteractionStore(initialLayout);
    const unsub = store.subscribe((next, prev) => {
      if (isBridgingInteraction) return;
      const patch = extractChangedBridgePatch(next, prev, globalGraphInteractionStore.getState());
      if (!patch) return;
      isBridgingInteraction = true;
      try {
        globalGraphInteractionStore.setState(patch);
      } finally {
        isBridgingInteraction = false;
      }
    });
    leafStoreRegistry.set(leafId, store);
    leafStoreUnsubscribes.set(leafId, unsub);
  }
  return store;
}

export function disposeLeafInteractionStore(leafId: string): void {
  leafStoreUnsubscribes.get(leafId)?.();
  leafStoreUnsubscribes.delete(leafId);
  leafStoreRegistry.delete(leafId);
}

/** Hook: Memoisasi satu store interaksi per graph leaf id */
export function useLeafGraphInteractionStore(
  leafId: string,
  initialLayout?: LayoutMode,
): StoreApi<GraphInteractionState> {
  const initialLayoutRef = useRef(initialLayout);
  return useMemo(() => getOrCreateLeafInteractionStore(leafId, initialLayoutRef.current), [leafId]);
}

export function useGraphInteractionStoreApi(): StoreApi<GraphInteractionState> {
  return useContext(GraphInteractionContext) ?? globalGraphInteractionStore;
}



export function useGraphInteractionStore(): GraphInteractionState;
export function useGraphInteractionStore<T>(selector: (state: GraphInteractionState) => T): T;
export function useGraphInteractionStore<T>(selector?: (state: GraphInteractionState) => T) {
  const api = useGraphInteractionStoreApi();
  return useStore(api, (selector ?? ((state) => state)) as (state: GraphInteractionState) => T);
}
