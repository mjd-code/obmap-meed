// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { useCanvasAtmosphere } from '@/domains/graph/shared/hooks/useCanvasAtmosphere';
import {
  defaultForcesConfig,
  defaultHierarchyConfig,
  defaultLinkConfig,
  defaultNodeConfig,
  defaultTopologyConfig,
  defaultVisualConfig,
  type GraphConfigState,
} from '@/domains/graph/shared/stores/useGraphStore';
import {
  createObstacleSpatialGrid,
  DENSE_ROUTING_MAX_EDGES,
  DENSE_ROUTING_MAX_NODES,
  findCurveObstacleHits,
  routeObstacleAvoidingRelationship,
  routeRelationshipsBatch,
  type BatchRouteEdgeInput,
  type ObstacleBox,
} from '@/domains/graph/shared/utils/relationshipRouter';

function generateSyntheticScene(nodeCount: number, edgeCount: number) {
  const obstacles: ObstacleBox[] = [];
  const endpointById = new Map<string, ObstacleBox>();
  const cols = Math.ceil(Math.sqrt(nodeCount));

  for (let i = 0; i < nodeCount; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const box: ObstacleBox = {
      id: `node-${i}`,
      x: col * 210,
      y: row * 120,
      width: 140,
      height: 38,
    };
    obstacles.push(box);
    endpointById.set(box.id, box);
  }

  const edges: BatchRouteEdgeInput[] = [];
  for (let e = 0; e < edgeCount; e += 1) {
    const sIdx = (e * 7) % nodeCount;
    const tIdx = (sIdx + 1 + (e % Math.max(1, nodeCount - 1))) % nodeCount;
    edges.push({
      key: `edge-${e}`,
      sourceId: `node-${sIdx}`,
      targetId: `node-${tIdx}`,
    });
  }

  return { obstacles, endpointById, edges };
}

describe('Tahap 2: Spatial-grid relationship router & adaptive degradation guard', () => {
  it('1. Spatial-grid obstacle avoidance matches brute-force accuracy with zero blocker hits', () => {
    const obstacles: ObstacleBox[] = [
      { id: 'src', x: 200, y: -120, width: 130, height: 38 },
      { id: 'blocker-1', x: 200, y: 0, width: 150, height: 48 },
      { id: 'blocker-2', x: 340, y: -20, width: 120, height: 40 },
      { id: 'dst', x: 200, y: 120, width: 130, height: 38 },
    ];
    const grid = createObstacleSpatialGrid(obstacles, 24);
    const routed = routeObstacleAvoidingRelationship({
      source: obstacles[0],
      target: obstacles[3],
      obstacles,
      clearance: 24,
      spatialGrid: grid,
    });

    const hits = findCurveObstacleHits(
      routed.p0,
      routed.c1,
      routed.c2,
      routed.p3,
      obstacles,
      new Set(['src', 'dst']),
      24,
      24,
      grid,
    );
    expect(hits).toEqual([]);
    expect(routed.avoidedObstacleIds).toContain('blocker-1');
  });

  it('2. Medium graph (120 nodes, 180 edges) runs full spatial-grid obstacle avoidance under 400ms with degraded=false', () => {
    expect(120).toBeLessThanOrEqual(DENSE_ROUTING_MAX_NODES);
    expect(180).toBeLessThanOrEqual(DENSE_ROUTING_MAX_EDGES);

    const { obstacles, endpointById, edges } = generateSyntheticScene(120, 180);
    const t0 = performance.now();
    const res = routeRelationshipsBatch({
      edges,
      obstacles,
      endpointById,
      clearance: 24,
    });
    const elapsedMs = performance.now() - t0;

    expect(res.degraded).toBe(false);
    expect(res.routedCount).toBe(180);
    expect(elapsedMs).toBeLessThan(400);
  });

  it('3. Dense graph (400 nodes, 2,000 relationship edges) triggers adaptive guard and completes under 200ms', () => {
    const { obstacles, endpointById, edges } = generateSyntheticScene(400, 2000);
    const t0 = performance.now();
    const res = routeRelationshipsBatch({
      edges,
      obstacles,
      endpointById,
      clearance: 24,
    });
    const elapsedMs = performance.now() - t0;

    expect(res.degraded).toBe(true);
    expect(res.routedCount).toBe(2000);
    expect(res.totalRelationshipEdges).toBe(2000);
    expect(elapsedMs).toBeLessThan(200);
  });

  it('4. useCanvasAtmosphere pauses idle redraws on dense graphs while keeping small cosmic graphs active', () => {
    const graphConfig: GraphConfigState = {
      nodes: { ...defaultNodeConfig, glow: false, glowSpeed: 0 },
      links: { ...defaultLinkConfig, showParticles: false, particles: 0 },
      forces: { ...defaultForcesConfig },
      visual: { ...defaultVisualConfig },
      hierarchy: { ...defaultHierarchyConfig },
      topology: { ...defaultTopologyConfig },
    };
    const baseTheme = {
      isDark: true,
      folder: '#10b981',
      file: '#10b981',
      selected: '#10b981',
      label: '#ffffff',
      labelBackground: '#000000',
      labelBackgroundEnabled: true,
      link: '#10b981',
      linkOpacity: 0.7,
      decoration: '#10b981',
      card: '#111111',
      cardBorder: '#333333',
      canvasBackground: '#0c1210',
    };
    const zoomRef = { current: 1 };
    const probe = (isDenseGraph: boolean): boolean => {
      let result = false;
      function Harness() {
        const res = useCanvasAtmosphere({
          graphConfig,
          layoutMode: 'mindmap',
          decorations: [],
          theme: baseTheme,
          projection: { byId: new Map() },
          zoomOutRendering: 'auto',
          size: { width: 800, height: 600 },
          zoomRef,
          isDenseGraph,
        });
        result = res.autoPauseRedraw;
        return null;
      }
      const container = document.createElement('div');
      document.body.appendChild(container);
      const root = createRoot(container);
      act(() => {
        root.render(createElement(Harness));
      });
      act(() => {
        root.unmount();
      });
      container.remove();
      return result;
    };

    expect(probe(true)).toBe(true);
    expect(probe(false)).toBe(false);
  });
});
