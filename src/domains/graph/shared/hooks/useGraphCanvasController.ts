import {
  useState,
  useRef,
  useMemo,
  useEffect,
  useCallback,
  useImperativeHandle,
  type ForwardedRef,
} from 'react';
import type { ForceGraphMethods } from 'react-force-graph-2d';
import type {
  RenderNode,
  RenderLink,
  NodeMetric,
} from '@/domains/graph/shared/utils/graph.types';
import type { GraphCanvasProps, GraphCanvasHandle } from '@/domains/graph/components/GraphCanvas';
import { useGraphEngineStore } from '@/domains/graph/shared/stores/useGraphEngineStore';
import {
  useGraphInteractionStore,
  useGraphInteractionStoreApi,
} from '@/domains/graph/shared/stores/useGraphInteractionStore';
import { useExplorerGraphSyncStore } from '@/domains/graph/shared/stores/useExplorerGraphSyncStore';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';
import { defaultLinkConfig, defaultTopologyConfig } from '@/domains/graph/shared/stores/useGraphStore';
import { buildGraphProjection } from '@/domains/graph/shared/utils/buildGraphProjection';
import { buildTheme } from '@/domains/graph/shared/utils/theme';
import { clearTextMeasureCache, measureRichNodeMetrics } from '@/domains/graph/shared/utils/textLayout';
import { fontEngine } from '@/domains/settings/shared/api/FontEngine';
import {
  computeUnboxedSolverMetric,
  resolveNodeDotVisualRadius,
  resolveUnboxedLabelPosition,
} from '@/domains/graph/shared/utils/unboxedNodeLayout';
import { resolveEffectiveTopicShape } from '@/domains/graph/shared/utils/drawAttachments';
import { resolveNodeSubtreeMode } from '@/domains/graph/shared/utils/subtreeCompose';
import {
  buildPaintSignature,
  resolveCascadingPaintMap,
} from '@/domains/graph/shared/utils/cascadingStyleResolver';
import {
  routeRelationshipsBatch,
  type BatchRouteEdgeInput,
  type ObstacleBox,
  type RoutedRelationshipGeometry,
} from '@/domains/graph/shared/utils/relationshipRouter';
import { hiddenByCollapse, pathwayOf, subtreeOf } from '@/domains/graph/shared/utils/graphTraversal';
import { resolveHierarchyLinkPaint, uniqueDepths } from '@/domains/graph/shared/utils/hierarchyColors';
import { useLayoutEngine } from '@/domains/graph/shared/hooks/useLayoutEngine';
import { useCanvasAtmosphere } from '@/domains/graph/shared/hooks/useCanvasAtmosphere';
import { useCanvasDragReparent } from '@/domains/graph/shared/hooks/useCanvasDragReparent';
import { useCanvasGestureBridge } from '@/domains/graph/shared/hooks/useCanvasGestureBridge';
import { useGraphPhysicsSimulation } from '@/domains/graph/shared/hooks/useGraphPhysicsSimulation';
import {
  LayoutTransitionController,
  prefersReducedMotion,
} from '@/domains/graph/shared/utils/transitionController';
import { drawNode, labelForNode, paintNodePointerArea } from '@/domains/graph/shared/utils/drawNode';
import { drawLink } from '@/domains/graph/shared/utils/drawLink';
import { usesPhysicsSimulation } from '@/domains/graph/shared/utils/layoutCategory';
import {
  calculateAdaptiveCameraLimits,
  seedDeterministicNodePositions,
  resolveAncestorsFromMap,
  topologyEnabled,
} from '@/domains/graph/shared/utils/cameraBounds';

const dashFor = (style: string | undefined, width: number): number[] => {
  if (style === 'dashed') return [width * 3, width * 2];
  if (style === 'dotted') return [1, width * 2];
  return [];
};

const parseDash = (value: string, width: number): number[] => {
  const parsed = value
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((part) => Number.isFinite(part) && part > 0);
  return parsed.length ? parsed : dashFor(undefined, width);
};

export function useGraphCanvasController(
  props: GraphCanvasProps,
  ref: ForwardedRef<GraphCanvasHandle>,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<
    ForceGraphMethods<RenderNode, RenderLink> & {
      refresh?: () => unknown;
      pauseAnimation?: () => unknown;
      resumeAnimation?: () => unknown;
    }
  >();
  const transition = useRef(new LayoutTransitionController());
  const zoomRef = useRef(1);
  const handledExplorerFocusNonce = useRef<number | null>(null);
  const isClampingPanRef = useRef(false);
  const hasInitialFitRef = useRef(false);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const nodeCache = useRef(new Map<string, RenderNode>());
  const routedRelationshipsCacheRef = useRef<{
    signature: string;
    map: Map<string, RoutedRelationshipGeometry>;
    degraded: boolean;
    nodeCount: number;
    edgeCount: number;
  } | null>(null);
  const isSimulatingRef = useRef(false);
  const simTickCountRef = useRef(0);
  const [timeLapseVisibleIds, setTimeLapseVisibleIds] = useState<Set<string> | null>(null);
  const [redrawTick, setRedrawTick] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const forceRedraw = useCallback(() => {
    setRedrawTick((tick) => (tick + 1) % 1000000);
  }, []);
  const nodeCanvasObjectMode = useCallback(
    () => (redrawTick >= 0 ? ('replace' as const) : ('replace' as const)),
    [redrawTick],
  );

  const engine = useGraphEngineStore();
  const interactionApi = useGraphInteractionStoreApi();
  const canvasMode = useGraphInteractionStore((s) => s.canvasMode);
  const layoutMode = useGraphInteractionStore((s) => s.layoutMode);
  const layoutArrangement = useGraphInteractionStore((s) => s.layoutArrangement);
  const orientation = useGraphInteractionStore((s) => s.orientation);
  const highlightMode = useGraphInteractionStore((s) => s.highlightMode);
  const collapsedIds = useGraphInteractionStore((s) => s.collapsedIds);
  const hoveredId = useGraphInteractionStore((s) => s.hoveredId);
  const focusedRootId = useGraphInteractionStore((s) => s.focusedRootId);
  const subtreeLayoutOverrides = useGraphInteractionStore((s) => s.subtreeLayoutOverrides);
  const branchColorOverrides = useGraphInteractionStore((s) => s.branchColorOverrides);
  const nodeStyleOverrides = useGraphInteractionStore((s) => s.nodeStyleOverrides);
  const boundaries = useGraphInteractionStore((s) => s.boundaries);
  const summaries = useGraphInteractionStore((s) => s.summaries);
  const relationships = useGraphInteractionStore((s) => s.relationships);
  const manualNodeOffsets = useGraphInteractionStore((s) => s.manualNodeOffsets);
  const showMindmapRelationships = useGraphInteractionStore((s) => s.showMindmapRelationships);
  const simulationCommand = useGraphInteractionStore((s) => s.simulationCommand);
  const isTimeLapseActive = useGraphInteractionStore((s) => s.isTimeLapseActive);

  const {
    setSubtreeLayoutOverride,
    setBranchColorOverride,
    promoteColorToBranch,
    setNodeStyleOverride,
    upsertBoundary,
    removeBoundary,
    upsertSummary,
    removeSummary,
    upsertRelationship,
    removeRelationship,
    setShowMindmapRelationships,
    setManualNodeOffset,
    tidyUpLayout,
    setFocusedRoot,
    toggleCollapsed,
    setCollapsed,
    setHovered,
    setSelected,
    setTransitionStatus,
    stopTimeLapse,
    setTimeLapseProgress,
  } = useMemo(() => interactionApi.getState(), [interactionApi]);
  const prevLayoutModeRef = useRef(layoutMode);

  const explorerHoveredNodeId = useExplorerGraphSyncStore(
    (state) => state.explorerHoveredNodeId,
  );
  const explorerFocusRequest = useExplorerGraphSyncStore(
    (state) => state.focusRequest,
  );
  const clearExplorerHoveredNode = useExplorerGraphSyncStore(
    (state) => state.clearExplorerHoveredNode,
  );

  // ResizeObserver untuk Container Kanvas
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setSize({ width, height });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Proyeksi Grafis
  const projection = useMemo(() => {
    const next = buildGraphProjection(props.graphData.nodes, props.graphData.links, {
      timeField: engine.timeField,
    });
    const activeIds = new Set(next.nodes.map((node) => node.id));
    const nodes = next.nodes.map((node) => {
      const existing = nodeCache.current.get(node.id);
      if (!existing) {
        nodeCache.current.set(node.id, node);
        return node;
      }
      Object.assign(existing, node);
      return existing;
    });
    for (const id of nodeCache.current.keys()) {
      if (!activeIds.has(id)) nodeCache.current.delete(id);
    }
    return { ...next, nodes, byId: new Map(nodes.map((node) => [node.id, node])) };
  }, [props.graphData.nodes, props.graphData.links, engine.timeField]);

  // Metrik Kartu Node (mengikuti opsi labelBox, showLabels, labelPosition, relSize & rich XMind metadata)
  const {
    labelBox,
    showLabels,
    labelField,
    labelSize,
    labelPosition,
    relSize,
    sizeByDepth,
    depthSizeInterval,
    autoShapeByFormat,
    formatMarkerStyle,
    topicShape,
    showMarkers,
    showTagPills,
  } = props.graphConfig.nodes;

  const shapeOverrideSignature = Object.entries(nodeStyleOverrides)
    .filter(([, ov]) => Boolean(ov?.topicShape))
    .map(([id, ov]) => `${id}:${ov.topicShape}`)
    .sort()
    .join(',');

  const metrics = useMemo(() => {
    const map = new Map<string, NodeMetric>();
    const nodeMetricConfig = {
      labelField,
      labelSize,
      topicShape,
      showMarkers,
      showTagPills,
    };
    const effectiveShowLabels = engine.showLabels && showLabels;
    const unboxedPlacement = resolveUnboxedLabelPosition(labelPosition, layoutMode, canvasMode);

    for (const node of projection.nodes) {
      const storeShape = nodeStyleOverrides[node.id]?.topicShape;
      const effectiveNode =
        storeShape && storeShape !== node.styleOverride?.topicShape
          ? { ...node, styleOverride: { ...node.styleOverride, topicShape: storeShape } }
          : node;

      if (effectiveShowLabels && labelBox) {
        const layout = measureRichNodeMetrics(effectiveNode, nodeMetricConfig);
        map.set(node.id, { width: layout.width, height: layout.height });
      } else if (effectiveShowLabels) {
        const label = labelForNode(effectiveNode, props.graphConfig.nodes);
        map.set(
          node.id,
          computeUnboxedSolverMetric(effectiveNode, props.graphConfig.nodes, label, unboxedPlacement),
        );
      } else {
        const dotDiameter = resolveNodeDotVisualRadius(effectiveNode, props.graphConfig.nodes) * 2;
        map.set(node.id, { width: dotDiameter, height: dotDiameter });
      }
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    projection.nodes,
    labelBox,
    showLabels,
    engine.showLabels,
    labelField,
    labelSize,
    labelPosition,
    layoutMode,
    canvasMode,
    relSize,
    sizeByDepth,
    depthSizeInterval,
    autoShapeByFormat,
    formatMarkerStyle,
    topicShape,
    showMarkers,
    showTagPills,
    shapeOverrideSignature,
  ]);

  const metricOf = useCallback(
    (node: RenderNode) => {
      const metric = metrics.get(node.id) ?? { width: 90, height: 28 };
      if (engine.zoomOutRendering !== 'full-detail') return metric;
      const scale = 1 / Math.max(0.05, zoomRef.current);
      return { width: metric.width * scale, height: metric.height * scale };
    },
    [metrics, engine.zoomOutRendering],
  );

  // Mesin Eksekusi Time-Lapse Hierarkis
  useEffect(() => {
    if (!isTimeLapseActive) {
      setTimeLapseVisibleIds(null);
      return;
    }

    const sortedNodes = [...projection.nodes].sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth;
      if (a.type === 'folder' && b.type !== 'folder') return -1;
      if (a.type !== 'folder' && b.type === 'folder') return 1;
      return a.name.localeCompare(b.name);
    });

    if (sortedNodes.length === 0) {
      stopTimeLapse();
      return;
    }

    setTimeLapseVisibleIds(new Set());
    setTimeLapseProgress(0, sortedNodes.length);

    let currentIndex = 0;
    const accumulated = new Set<string>();

    const timer = setInterval(() => {
      if (currentIndex >= sortedNodes.length) {
        clearInterval(timer);
        stopTimeLapse();
        return;
      }

      accumulated.add(sortedNodes[currentIndex].id);
      setTimeLapseVisibleIds(new Set(accumulated));
      currentIndex++;
      setTimeLapseProgress(currentIndex, sortedNodes.length);
    }, 120);

    return () => clearInterval(timer);
  }, [isTimeLapseActive, projection, stopTimeLapse, setTimeLapseProgress]);

  // Filter Visibilitas Node (folder/file toggles + collapse + search/depth/tags)
  const visibleIds = useMemo(() => {
    const hidden = hiddenByCollapse(projection, collapsedIds);
    const focusSet = focusedRootId ? subtreeOf(projection, focusedRootId) : null;
    const term = props.search.trim().toLowerCase();
    const content = props.contentFilter.trim().toLowerCase();
    const tag = props.tagFilter.trim().toLowerCase().replace(/^#/, '');

    return projection.nodes
      .filter((node) => {
        if (hidden.has(node.id)) return false;
        if (focusSet && !focusSet.has(node.id)) return false;
        if (!props.graphConfig.nodes.showFolderNodes && node.type === 'folder') return false;
        if (!props.graphConfig.nodes.showFileNodes && node.type !== 'folder') return false;
        if (node.depth < props.minDepth || node.depth > props.maxDepth) return false;
        if (term && !node.name.toLowerCase().includes(term)) return false;
        if (content && !node.content.toLowerCase().includes(content)) return false;
        if (tag && !node.tags.some((t) => t.toLowerCase().replace(/^#/, '') === tag)) return false;
        return true;
      })
      .map((n) => n.id);
  }, [
    projection,
    collapsedIds,
    focusedRootId,
    props.search,
    props.contentFilter,
    props.tagFilter,
    props.minDepth,
    props.maxDepth,
    props.graphConfig.nodes.showFolderNodes,
    props.graphConfig.nodes.showFileNodes,
  ]);

  const effectiveSubtreeOverrides = useMemo(() => {
    const merged = { ...subtreeLayoutOverrides };
    for (const node of projection.nodes) {
      if (!merged[node.id] && node.structureClass) {
        merged[node.id] = node.structureClass;
      }
    }
    return merged;
  }, [projection.nodes, subtreeLayoutOverrides]);

  // Layout Engine Computation (menggunakan parameter jarak dari useGraphEngineStore)
  const geometry = useLayoutEngine(projection, {
    mode: layoutMode,
    width: size.width,
    height: size.height,
    orientation,
    levelGap: engine.levelDistance || 110,
    siblingGap: engine.laneHeight || 46,
    laneGap: engine.laneHeight || 46,
    ribAngle: Math.PI / 4,
    rootId: focusedRootId ?? undefined,
    visibleIds,
    nodeMetrics: metrics,
    subtreeOverrides: effectiveSubtreeOverrides,
    boundaries,
    summaries,
    manualOffsets: layoutArrangement === 'custom' ? manualNodeOffsets : undefined,
  });

  // Display Data untuk ForceGraph2D (dengan initial seeding & filter topologi + mode mindmap)
  const displayData = useMemo(() => {
    const visible = new Set(timeLapseVisibleIds ?? visibleIds);
    const nodes = projection.nodes.filter((n) => visible.has(n.id));

    seedDeterministicNodePositions(
      nodes,
      projection.parentByChild,
      nodeCache.current,
      geometry.targets,
      layoutMode,
    );

    const links: RenderLink[] = projection.links.filter((l) => {
      const s = typeof l.source === 'object' ? (l.source as RenderNode).id : l.source;
      const t = typeof l.target === 'object' ? (l.target as RenderNode).id : l.target;

      if (canvasMode === 'mindmap' && l.type !== 'hierarchy' && !showMindmapRelationships) {
        return false;
      }

      return visible.has(s) && visible.has(t) && topologyEnabled(l.type, props.graphConfig);
    });

    if (canvasMode === 'mindmap' && showMindmapRelationships) {
      for (const rel of relationships) {
        if (visible.has(rel.sourceId) && visible.has(rel.targetId)) {
          links.push({
            source: rel.sourceId,
            target: rel.targetId,
            type: 'relationship',
            role: 'relationship',
            relationship: rel,
          });
        }
      }
    }

    return { nodes, links };
  }, [
    projection,
    visibleIds,
    timeLapseVisibleIds,
    props.graphConfig,
    geometry.targets,
    layoutMode,
    canvasMode,
    showMindmapRelationships,
    relationships,
  ]);

  // Obstacle-Avoiding Relationships & [[Wikilinks]] Router saat berada di Mindmap Mode
  // Memoized by node positions & edge topology so pan/zoom/hover/selection never recomputes curves.
  const routedRelationshipsResult = useMemo(() => {
    if (canvasMode !== 'mindmap' || !showMindmapRelationships) {
      return {
        map: new Map<string, RoutedRelationshipGeometry>(),
        degraded: false,
        nodeCount: 0,
        edgeCount: 0,
      };
    }

    const isBoxed = Boolean(engine.showLabels && showLabels && labelBox);
    const sigParts: string[] = [
      isBoxed ? 'B1' : 'B0',
      String(displayData.nodes.length),
      String(displayData.links.length),
    ];

    const obstacles: ObstacleBox[] = new Array(displayData.nodes.length);
    const obstacleById = new Map<string, ObstacleBox>();
    const endpointById = new Map<string, ObstacleBox>();

    for (let i = 0; i < displayData.nodes.length; i += 1) {
      const node = displayData.nodes[i];
      const t = geometry.targets.get(node.id);
      const m = metrics.get(node.id) ?? { width: 140, height: 38 };
      const nx = t?.x ?? node.x ?? 0;
      const ny = t?.y ?? node.y ?? 0;
      const box: ObstacleBox = {
        id: node.id,
        x: nx,
        y: ny,
        width: m.width,
        height: m.height,
      };
      obstacles[i] = box;
      obstacleById.set(node.id, box);
      if (isBoxed) {
        endpointById.set(node.id, box);
      } else {
        const dotDia = (resolveNodeDotVisualRadius(node, props.graphConfig.nodes) + 1.5) * 2;
        endpointById.set(node.id, { ...box, width: dotDia, height: dotDia });
      }
      sigParts.push(`${node.id}:${Math.round(nx)},${Math.round(ny)},${Math.round(m.width)},${Math.round(m.height)}`);
    }

    const edges: BatchRouteEdgeInput[] = [];
    for (let i = 0; i < displayData.links.length; i += 1) {
      const l = displayData.links[i];
      if ((l.type ?? 'hierarchy') === 'hierarchy') continue;
      const sId = typeof l.source === 'object' ? (l.source as RenderNode).id : l.source;
      const tId = typeof l.target === 'object' ? (l.target as RenderNode).id : l.target;
      if (!endpointById.has(sId) || !endpointById.has(tId)) continue;
      const key = l.relationship?.id ?? `${sId}->${tId}:${l.type ?? 'link'}`;
      const off = l.relationship?.curvatureOffset;
      edges.push({ key, sourceId: sId, targetId: tId, curvatureOffset: off });
      sigParts.push(
        off ? `${key}@${Math.round(off.x)},${Math.round(off.y)}` : key,
      );
    }

    const signature = sigParts.join('|');
    const cached = routedRelationshipsCacheRef.current;
    if (cached && cached.signature === signature) {
      return {
        map: cached.map,
        degraded: cached.degraded,
        nodeCount: cached.nodeCount,
        edgeCount: cached.edgeCount,
      };
    }

    const batch = routeRelationshipsBatch({
      edges,
      obstacles,
      endpointById,
      clearance: 24,
    });
    const nextCache = {
      signature,
      map: batch.map,
      degraded: batch.degraded,
      nodeCount: obstacles.length,
      edgeCount: batch.totalRelationshipEdges,
    };
    routedRelationshipsCacheRef.current = nextCache;
    return {
      map: nextCache.map,
      degraded: nextCache.degraded,
      nodeCount: nextCache.nodeCount,
      edgeCount: nextCache.edgeCount,
    };
  }, [
    canvasMode,
    showMindmapRelationships,
    displayData.nodes,
    displayData.links,
    geometry.targets,
    metrics,
    engine.showLabels,
    showLabels,
    labelBox,
    props.graphConfig.nodes,
  ]);
  const routedRelationshipsMap = routedRelationshipsResult.map;
  const relationshipDegradedInfo = useMemo(
    () => ({
      degraded: routedRelationshipsResult.degraded,
      nodeCount: routedRelationshipsResult.nodeCount,
      edgeCount: routedRelationshipsResult.edgeCount,
    }),
    [
      routedRelationshipsResult.degraded,
      routedRelationshipsResult.nodeCount,
      routedRelationshipsResult.edgeCount,
    ],
  );

  // Precompute subtree modes so paintLink never walks ancestor chains per link per frame
  const nodeSubtreeModeMap = useMemo(() => {
    if (Object.keys(effectiveSubtreeOverrides).length === 0) return null;
    const map = new Map<string, ReturnType<typeof resolveNodeSubtreeMode>>();
    for (const node of displayData.nodes) {
      map.set(
        node.id,
        resolveNodeSubtreeMode(
          node.id,
          layoutMode,
          projection.parentByChild,
          effectiveSubtreeOverrides,
        ),
      );
    }
    return map;
  }, [displayData.nodes, layoutMode, projection.parentByChild, effectiveSubtreeOverrides]);

  // Eksekutor Transisi Layout & Animasi Deterministik <-> Free-Force
  useEffect(() => {
    const controller = transition.current;
    const modeChanged = prevLayoutModeRef.current !== layoutMode;
    prevLayoutModeRef.current = layoutMode;

    if (usesPhysicsSimulation(layoutMode)) {
      isSimulatingRef.current = true;
      simTickCountRef.current = 0;
      controller.release(displayData.nodes);
      graphRef.current?.d3ReheatSimulation?.();
      setIsTransitioning(false);
      setTransitionStatus('idle');
      if (!hasInitialFitRef.current || modeChanged) {
        hasInitialFitRef.current = true;
        window.setTimeout(() => graphRef.current?.zoomToFit?.(400, 60), 250);
      }
      return;
    }

    isSimulatingRef.current = false;

    setIsTransitioning(true);
    setTransitionStatus('animating');
    controller.run(displayData.nodes, geometry.targets, {
      duration: 480,
      reducedMotion: prefersReducedMotion(),
      onDone: () => {
        setIsTransitioning(false);
        forceRedraw();
        setTransitionStatus('idle');
        if (!hasInitialFitRef.current || modeChanged) {
          hasInitialFitRef.current = true;
          requestAnimationFrame(() => graphRef.current?.zoomToFit?.(400, 60));
        }
      },
    });

    return () => {
      controller.cancel();
      setIsTransitioning(false);
    };
  }, [geometry, displayData.nodes, layoutMode, setTransitionStatus, forceRedraw]);

  useEffect(() => () => transition.current.cancel(), []);

  // Transisi animasi halus saat Expand / Collapse cabang mindmap
  const handleSmoothToggleCollapse = useCallback(
    (nodeId: string) => {
      if (collapsedIds.includes(nodeId)) {
        toggleCollapsed(nodeId);
        return;
      }

      const parentNode = nodeCache.current.get(nodeId);
      const targetX = parentNode?.x ?? parentNode?.fx ?? 0;
      const targetY = parentNode?.y ?? parentNode?.fy ?? 0;

      const descendants = subtreeOf(projection, nodeId);
      descendants.delete(nodeId);

      if (descendants.size === 0 || usesPhysicsSimulation(layoutMode)) {
        toggleCollapsed(nodeId);
        return;
      }

      const collapseTargets = new Map(geometry.targets);
      for (const childId of descendants) {
        collapseTargets.set(childId, { x: targetX, y: targetY });
      }

      setIsTransitioning(true);
      setTransitionStatus('animating');
      transition.current.run(displayData.nodes, collapseTargets, {
        duration: 280,
        reducedMotion: prefersReducedMotion(),
        onDone: () => {
          setIsTransitioning(false);
          forceRedraw();
          setTransitionStatus('idle');
          toggleCollapsed(nodeId);
        },
      });
    },
    [
      collapsedIds,
      projection,
      geometry.targets,
      displayData.nodes,
      layoutMode,
      toggleCollapsed,
      setTransitionStatus,
      forceRedraw,
    ],
  );

  const appTheme = useThemeStore((state) => state.appearance.presetId);
  const appThemeMode = useThemeStore((state) => state.appearance.mode);
  const appThemeColors = useThemeStore((state) => state.theme.colors);
  const customCssSnippet = useThemeStore((state) => state.customCssSnippet);

  // Tema Grafis (terhubung ke unified `--sidra-*` DOM tokens -> memicu repaint Rule 10)
  const theme = useMemo(() => {
    void appTheme;
    void appThemeMode;
    void appThemeColors;
    void customCssSnippet;
    return buildTheme(props.graphConfig);
  }, [props.graphConfig, appTheme, appThemeMode, appThemeColors, customCssSnippet]);

  // Visual-Only Dual Pipeline (XMIND-STEP-03): resolusi 4-lapis warna & kontras terpisah dari geometry layout
  const paintSignature = buildPaintSignature({
    skeletonPreset: props.graphConfig.hierarchy?.skeletonPreset,
    canvasBackground: theme.canvasBackground,
    labelBackground: theme.labelBackground,
    autoColorBy: props.graphConfig.nodes.autoColorBy,
    labelBox: props.graphConfig.nodes.labelBox,
    showLabels: engine.showLabels && props.graphConfig.nodes.showLabels,
    hierarchy: props.graphConfig.hierarchy,
    branchLineStyle: props.graphConfig.links.branchLineStyle,
    taperedTrunk: props.graphConfig.links.taperedTrunk,
    branchColorOverrides,
    nodeStyleOverrides,
    appTheme: `${appTheme}:${appThemeMode}`,
    customCssSnippet,
  });

  const resolvedPaintMap = useMemo(() => {
    const nodeBranchColorById = new Map<string, string | undefined>();
    for (const n of projection.nodes) {
      nodeBranchColorById.set(n.id, n.branchColor);
    }
    return resolveCascadingPaintMap(projection.nodes, {
      theme,
      config: props.graphConfig,
      parentByChild: projection.parentByChild,
      branchColorOverrides,
      nodeStyleOverrides,
      nodeBranchColorById,
      summaries,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projection.nodes, projection.parentByChild, paintSignature, summaries]);

  // Pathway Highlight (menggabungkan hover canvas & hover File Explorer)
  const activeHoverId = explorerHoveredNodeId ?? hoveredId;
  const pathway = useMemo(
    () => (highlightMode === 'pathway' ? pathwayOf(projection, activeHoverId) : new Set<string>()),
    [projection, activeHoverId, highlightMode],
  );

  // Sinkronisasi Seleksi & Focus Request dari File Explorer
  const selectedNodeId = props.selectedNode ? props.selectedNode.id : null;
  useEffect(() => {
    setSelected(selectedNodeId);
  }, [selectedNodeId, setSelected]);

  useEffect(() => {
    if (!explorerFocusRequest) return;
    if (handledExplorerFocusNonce.current === explorerFocusRequest.nonce) return;

    const targetId = explorerFocusRequest.nodeId;
    const ancestorsToUncollapse = resolveAncestorsFromMap(
      targetId,
      projection.parentByChild,
      collapsedIds,
    );

    if (ancestorsToUncollapse.length > 0) {
      setCollapsed(collapsedIds.filter((id) => !ancestorsToUncollapse.includes(id)));
      return;
    }

    const target = displayData.nodes.find((node) => node.id === targetId);
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y) || !graphRef.current) {
      return;
    }

    handledExplorerFocusNonce.current = explorerFocusRequest.nonce;
    graphRef.current.centerAt?.(target.x as number, target.y as number, 450);
    graphRef.current.zoom?.(2.1, 450);
  }, [
    explorerFocusRequest,
    projection.parentByChild,
    collapsedIds,
    setCollapsed,
    displayData.nodes,
  ]);

  // Atmosphere Particles
  const isDenseGraph = displayData.nodes.length >= 150 || displayData.links.length > 250;
  const atmosphere = useCanvasAtmosphere({
    graphConfig: props.graphConfig,
    layoutMode,
    decorations: geometry.decorations,
    theme,
    projection,
    zoomOutRendering: engine.zoomOutRendering,
    size,
    zoomRef,
    isDenseGraph,
  });

  // Pause ForceGraph2D animation loop on hidden tabs so background canvases never
  // burn main-thread frames or starve active views.
  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    if (props.isActive === false) {
      graph.pauseAnimation?.();
      return;
    }
    graph.resumeAnimation?.();
    graph.refresh?.();
  }, [props.isActive]);

  // Simulasi Fisika D3
  useGraphPhysicsSimulation({
    graphRef,
    layoutMode,
    config: props.graphConfig,
    simulationCommand,
    nodes: displayData.nodes,
    transitionRef: transition,
  });

  // Camera Bounds & Adaptive Min Zoom
  const { minZoom: minZoomLimit, panBounds } = useMemo(
    () =>
      calculateAdaptiveCameraLimits({
        nodes: displayData.nodes,
        viewportWidth: size.width,
        viewportHeight: size.height,
        layoutMode,
        orientation,
        geometryBounds: geometry.bounds,
      }),
    [displayData.nodes, size.width, size.height, layoutMode, orientation, geometry.bounds],
  );

  const clampPanToBounds = useCallback(() => {
    if (isClampingPanRef.current || !graphRef.current) return;
    const graph = graphRef.current;
    const center = graph.centerAt?.();
    if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y)) return;

    const clampedX = Math.max(panBounds.minX, Math.min(panBounds.maxX, center.x));
    const clampedY = Math.max(panBounds.minY, Math.min(panBounds.maxY, center.y));

    if (Math.abs(center.x - clampedX) > 0.5 || Math.abs(center.y - clampedY) > 0.5) {
      isClampingPanRef.current = true;
      graph.centerAt(clampedX, clampedY);
      isClampingPanRef.current = false;
    }
  }, [panBounds]);

  // Drag Reparenting Hook
  const dragReparent = useCanvasDragReparent({
    nodes: displayData.nodes,
    parentByChild: projection.parentByChild,
    childrenByParent: projection.childrenByParent,
    layoutMode,
    layoutArrangement,
    layoutTargets: geometry.targets,
    transitionRef: transition,
    graphRef,
    manualNodeOffsets,
    onManualOffsetChange: setManualNodeOffset,
    onNodeMove: props.onNodeMove,
  });

  // Gesture Bridge (Touch, Click, Double Click)
  const gestureBridge = useCanvasGestureBridge({
    containerRef,
    graphRef,
    zoomRef,
    nodes: displayData.nodes,
    rawNodes: props.graphData.nodes,
    selectedNode: props.selectedNode,
    onNodeSelect: props.onNodeSelect,
    onNodeOpen: props.onNodeOpen,
    onToggleCollapse: handleSmoothToggleCollapse,
    setSelected,
    onCanvasInteraction: () => clearExplorerHoveredNode(),
  });

  // Reactive Canvas Frame Invalidation (Rule 10): paksa repaint Canvas2D dalam mode statis (< 2ms Visual-Only path)
  useEffect(() => {
    forceRedraw();
  }, [
    props.graphConfig,
    engine,
    theme,
    resolvedPaintMap,
    routedRelationshipsMap,
    boundaries,
    summaries,
    showMindmapRelationships,
    activeHoverId,
    props.selectedNode?.id,
    collapsedIds,
    pathway,
    forceRedraw,
  ]);

  useEffect(() => {
    return fontEngine.onTypographyInvalidated(() => {
      clearTextMeasureCache();
      forceRedraw();
      graphRef.current?.refresh?.();
    });
  }, [forceRedraw]);

  // Imperative Handle
  useImperativeHandle(
    ref,
    () => ({
      smartZoom: (action) => gestureBridge.smartZoom(action),
      refresh: () => forceRedraw(),
    }),
    [gestureBridge, forceRedraw],
  );

  const visibleDepths = useMemo(() => uniqueDepths(displayData.nodes), [displayData.nodes]);
  const isPhysicsActive = usesPhysicsSimulation(layoutMode);

  return {
    containerRef,
    graphRef,
    size,
    displayData,
    theme,
    geometry,
    visibleDepths,
    atmosphere,
    dragReparent,
    gestureBridge,
    isPhysicsActive,
    isTransitioning,
    relationshipDegradedInfo,
    minZoomLimit,
    layoutMode,
    canvasMode,
    subtreeLayoutOverrides: effectiveSubtreeOverrides,
    branchColorOverrides,
    nodeStyleOverrides,
    boundaries,
    summaries,
    relationships,
    manualNodeOffsets,
    showMindmapRelationships,
    focusedRootId,
    actions: {
      setFocusedRoot,
      setSubtreeLayoutOverride,
      setBranchColorOverride,
      promoteColorToBranch,
      setNodeStyleOverride,
      upsertBoundary,
      removeBoundary,
      upsertSummary,
      removeSummary,
      upsertRelationship,
      removeRelationship,
      setShowMindmapRelationships,
      setManualNodeOffset,
      tidyUpLayout,
      toggleCollapsed: handleSmoothToggleCollapse,
      nodeCanvasObjectMode,
      handleHover: (node: RenderNode | null) => {
        if (node) clearExplorerHoveredNode();
        setHovered(node?.id ?? null);
      },
      paintNode: (node: RenderNode, ctx: CanvasRenderingContext2D, globalScale: number) => {
        zoomRef.current = globalScale;
        drawNode(ctx, node, {
          theme,
          zoom: globalScale,
          selected: props.selectedNode?.id === node.id,
          hovered: activeHoverId === node.id,
          dimmed: pathway.size > 0 && !pathway.has(node.id),
          collapsed: collapsedIds.includes(node.id),
          isRoot: node.parentId === null,
          showLabels: engine.showLabels && props.graphConfig.nodes.showLabels,
          labelThreshold: engine.labelZoomThreshold,
          preserveDetail: engine.zoomOutRendering === 'full-detail',
          config: props.graphConfig.nodes,
          glowPhase: atmosphere.glowPhase.current,
          isDragged: dragReparent.dragRef.current.draggedNodeId === node.id,
          isDropTarget: dragReparent.dragRef.current.hoveredTargetId === node.id,
          dropTargetValid: dragReparent.dragRef.current.isValidDrop,
          resolvedPaint: resolvedPaintMap.get(node.id),
          layoutMode,
          canvasMode,
        });
      },
      paintPointer: (node: RenderNode, color: string, ctx: CanvasRenderingContext2D, globalScale: number) => {
        paintNodePointerArea(
          ctx,
          node,
          color,
          node.parentId === null,
          {
            ...props.graphConfig.nodes,
            showLabels: engine.showLabels && props.graphConfig.nodes.showLabels,
          },
          globalScale || zoomRef.current,
          engine.zoomOutRendering === 'full-detail',
        );
      },
      paintLink: (link: RenderLink, ctx: CanvasRenderingContext2D, globalScale: number) => {
        const source = link.source as RenderNode;
        const target = link.target as RenderNode;
        if (typeof source !== 'object' || typeof target !== 'object') return;

        const type = link.type ?? 'hierarchy';
        const densePhysicsSettling =
          isPhysicsActive && isSimulatingRef.current && displayData.links.length > 250;
        if (densePhysicsSettling && type !== 'hierarchy') {
          const sIdx = (source as RenderNode & { index?: number }).index ?? 0;
          const tIdx = (target as RenderNode & { index?: number }).index ?? 0;
          if ((sIdx + tIdx + simTickCountRef.current) % 2 !== 0) {
            return;
          }
        }

        const sourceMode = nodeSubtreeModeMap
          ? (nodeSubtreeModeMap.get(source.id) ?? layoutMode)
          : layoutMode;
        const targetMode = nodeSubtreeModeMap
          ? (nodeSubtreeModeMap.get(target.id) ?? layoutMode)
          : layoutMode;

        if (
          sourceMode === 'fishbone' &&
          targetMode === 'fishbone' &&
          type === 'hierarchy'
        ) {
          return;
        }

        const linkTypeKey = type as keyof typeof props.graphConfig.topology.styles;
        const style =
          props.graphConfig.topology.styles[linkTypeKey] ??
          props.graphConfig.topology.styles.backlink ??
          props.graphConfig.topology.styles.hierarchy;
        const defaultTypeStyle =
          defaultTopologyConfig.styles[linkTypeKey] ??
          defaultTopologyConfig.styles.backlink ??
          defaultTopologyConfig.styles.hierarchy;
        const widthScale = props.graphConfig.links.width / defaultLinkConfig.width;
        const opacityScale = props.graphConfig.links.opacity / defaultLinkConfig.opacity;
        const usesDefaultTypeColor = style.color === defaultTypeStyle.color;

        const targetPaint = resolvedPaintMap.get(target.id);
        const sourcePaint = resolvedPaintMap.get(source.id);
        const useCascadeLinkPaint =
          type === 'hierarchy' && Boolean(targetPaint?.hasExplicitCascade);

        const hierarchyPaint =
          props.graphConfig.hierarchy.enabled && type === 'hierarchy'
            ? resolveHierarchyLinkPaint(source.depth, target.depth, props.graphConfig.hierarchy)
            : null;
        const rel = link.relationship;
        const isMindmapNonHierarchy = canvasMode === 'mindmap' && type !== 'hierarchy';
        const routedKey = rel?.id ?? `${source.id}->${target.id}:${type}`;
        const routedRelationship = isMindmapNonHierarchy
          ? routedRelationshipsMap.get(routedKey)
          : undefined;
        const isRelationshipFocused =
          activeHoverId === source.id ||
          activeHoverId === target.id ||
          props.selectedNode?.id === source.id ||
          props.selectedNode?.id === target.id;
        const suppressDenseDetails =
          densePhysicsSettling ||
          (isMindmapNonHierarchy &&
            relationshipDegradedInfo.degraded &&
            !isRelationshipFocused &&
            displayData.links.length > 400);

        const strokeColor =
          rel?.color ??
          (useCascadeLinkPaint && targetPaint
            ? targetPaint.lineColor
            : hierarchyPaint
              ? hierarchyPaint.color
              : usesDefaultTypeColor
                ? isMindmapNonHierarchy
                  ? theme.selected || theme.link
                  : theme.link
                : style.color);

        const relDash =
          rel?.dashStyle === 'solid'
            ? []
            : rel?.dashStyle === 'dotted'
              ? [2, 4]
              : isMindmapNonHierarchy
                ? [6, 4]
                : style.lineStyle === 'solid'
                  ? parseDash(props.graphConfig.links.dashArray, style.width * widthScale)
                  : dashFor(style.lineStyle, style.width * widthScale);

        const preserveDetail = engine.zoomOutRendering === 'full-detail';
        const effectiveZoom = globalScale || zoomRef.current;
        const dotScale = preserveDetail ? 1 / Math.max(0.05, effectiveZoom) : 1;
        const sourceDotRadius =
          (resolveNodeDotVisualRadius(source, props.graphConfig.nodes) + 1.5) * dotScale;
        const targetDotRadius =
          (resolveNodeDotVisualRadius(target, props.graphConfig.nodes) + 1.5) * dotScale;

        drawLink(ctx, source, target, {
          mode: layoutMode,
          sourceMode,
          targetMode,
          branchLineStyle: props.graphConfig.links.branchLineStyle,
          taperedTrunk: props.graphConfig.links.taperedTrunk,
          sourceTopicShape:
            sourcePaint?.topicShape ?? resolveEffectiveTopicShape(source, props.graphConfig.nodes),
          targetTopicShape:
            targetPaint?.topicShape ?? resolveEffectiveTopicShape(target, props.graphConfig.nodes),
          linkType: type,
          routedRelationship,
          arrowMode: suppressDenseDetails
            ? 'none'
            : rel?.arrowMode ?? (isMindmapNonHierarchy ? 'forward' : undefined),
          relationshipLabel: suppressDenseDetails ? undefined : rel?.label,
          boxed: Boolean(
            engine.showLabels &&
              props.graphConfig.nodes.showLabels &&
              props.graphConfig.nodes.labelBox,
          ),
          sourceDotRadius,
          targetDotRadius,
          theme,
          color: strokeColor,
          width:
            useCascadeLinkPaint && sourcePaint
              ? Math.max(0.25, sourcePaint.lineWidth * widthScale)
              : Math.max(0.25, style.width * widthScale),
          opacity: isMindmapNonHierarchy
            ? isRelationshipFocused
              ? 0.85
              : relationshipDegradedInfo.degraded
                ? 0.22
                : 0.35
            : hierarchyPaint?.opacity ?? Math.min(1, style.opacity * opacityScale),
          dash: relDash,
          dimmed: pathway.size > 0 && !(pathway.has(source.id) && pathway.has(target.id)),
          showArrow: suppressDenseDetails
            ? false
            : isMindmapNonHierarchy
              ? (rel?.arrowMode ?? 'forward') !== 'none'
              : props.graphConfig.links.showArrows,
          arrowLength: props.graphConfig.links.arrowLength,
          arrowRelPos: props.graphConfig.links.arrowRelPos,
          curvature: props.graphConfig.links.curvature,
          curveRotation: props.graphConfig.links.curveRotation,
          particles: suppressDenseDetails
            ? 0
            : props.graphConfig.links.showParticles
              ? props.graphConfig.links.particles
              : 0,
          particleWidth: props.graphConfig.links.particleWidth,
          particleColor: hierarchyPaint ? hierarchyPaint.color : props.graphConfig.links.particleColor,
          particleProgress: atmosphere.particleProgress.current,
          zoom: effectiveZoom,
          preserveDetail,
          metricOf,
        });
      },
      renderDecorations: (ctx: CanvasRenderingContext2D, globalScale: number) => {
        atmosphere.renderDecorations(ctx, globalScale);
      },
      handleEngineTick: () => {
        if (!isPhysicsActive) return;
        isSimulatingRef.current = true;
        simTickCountRef.current += 1;
      },
      handleEngineStop: () => {
        if (isSimulatingRef.current) {
          isSimulatingRef.current = false;
          forceRedraw();
        }
      },
      handleZoomEnd: () => {
        gestureBridge.updateToolbarPosition();
        clampPanToBounds();
      },
    },
  };
}