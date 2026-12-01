/**
 * Obstacle-Avoiding Cubic Bezier Router for Mindmap cross-branch `[[wikilinks]]`
 * and manual `RelationshipEdge` connectors.
 *
 * Samples intermediate card AABBs along candidate Bezier arcs and automatically
 * expands perpendicular corridor control points `(c1, c2)` until the curve avoids
 * all non-endpoint obstacles by at least `clearance` pixels.
 */

import type { LayoutPoint } from '@/domains/graph/shared/utils/graph.types';
import { anchorOnCard } from '@/domains/graph/shared/utils/layoutMath';

export interface ObstacleBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoutedRelationshipGeometry {
  p0: LayoutPoint;
  c1: LayoutPoint;
  c2: LayoutPoint;
  p3: LayoutPoint;
  midPoint: LayoutPoint;
  avoidedObstacleIds: string[];
  pointAt: (t: number) => LayoutPoint;
  tangentAt: (t: number) => number;
}

export interface RouteRelationshipParams {
  source: ObstacleBox;
  target: ObstacleBox;
  obstacles: ObstacleBox[];
  clearance?: number;
  curvatureOffset?: LayoutPoint;
  spatialGrid?: ObstacleSpatialGrid;
}

export const DENSE_ROUTING_MAX_NODES = 150;
export const DENSE_ROUTING_MAX_EDGES = 250;

export interface ObstacleSpatialGrid {
  readonly cellSize: number;
  readonly clearance: number;
  readonly obstacles: ObstacleBox[];
  queryAABB: (
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    clearance: number,
    excludeIds?: Set<string>,
  ) => ObstacleBox[];
}

function cellHash(cx: number, cy: number): number {
  return (cx + 1048576) * 2097152 + (cy + 1048576);
}

/**
 * Builds a uniform 2D spatial grid over obstacle AABBs (expanded by `clearance`)
 * for O(1) average-case broad-phase curve intersection queries.
 */
export function createObstacleSpatialGrid(
  obstacles: ObstacleBox[],
  clearance = 24,
  cellSize = 180,
): ObstacleSpatialGrid {
  const cells = new Map<number, number[]>();
  const halfW = new Float64Array(obstacles.length);
  const halfH = new Float64Array(obstacles.length);

  for (let idx = 0; idx < obstacles.length; idx += 1) {
    const box = obstacles[idx];
    const hw = box.width / 2 + clearance;
    const hh = box.height / 2 + clearance;
    halfW[idx] = hw;
    halfH[idx] = hh;

    const minCx = Math.floor((box.x - hw) / cellSize);
    const maxCx = Math.floor((box.x + hw) / cellSize);
    const minCy = Math.floor((box.y - hh) / cellSize);
    const maxCy = Math.floor((box.y + hh) / cellSize);

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const key = cellHash(cx, cy);
        let bucket = cells.get(key);
        if (!bucket) {
          bucket = [];
          cells.set(key, bucket);
        }
        bucket.push(idx);
      }
    }
  }

  const seenStamp = new Int32Array(obstacles.length);
  let currentStamp = 0;

  return {
    cellSize,
    clearance,
    obstacles,
    queryAABB(minX, minY, maxX, maxY, queryClearance, excludeIds) {
      if (obstacles.length === 0) return [];
      const extraPad = Math.max(0, queryClearance - clearance);
      const qMinX = minX - extraPad;
      const qMaxX = maxX + extraPad;
      const qMinY = minY - extraPad;
      const qMaxY = maxY + extraPad;

      const minCx = Math.floor(qMinX / cellSize);
      const maxCx = Math.floor(qMaxX / cellSize);
      const minCy = Math.floor(qMinY / cellSize);
      const maxCy = Math.floor(qMaxY / cellSize);

      currentStamp += 1;
      if (currentStamp >= 0x7fffffff) {
        seenStamp.fill(0);
        currentStamp = 1;
      }
      const stamp = currentStamp;
      const out: ObstacleBox[] = [];

      for (let cx = minCx; cx <= maxCx; cx += 1) {
        for (let cy = minCy; cy <= maxCy; cy += 1) {
          const bucket = cells.get(cellHash(cx, cy));
          if (!bucket) continue;
          for (let b = 0; b < bucket.length; b += 1) {
            const idx = bucket[b];
            if (seenStamp[idx] === stamp) continue;
            seenStamp[idx] = stamp;
            const box = obstacles[idx];
            if (excludeIds?.has(box.id)) continue;
            const hw = box.width / 2 + queryClearance;
            const hh = box.height / 2 + queryClearance;
            if (
              box.x + hw >= minX &&
              box.x - hw <= maxX &&
              box.y + hh >= minY &&
              box.y - hh <= maxY
            ) {
              out.push(box);
            }
          }
        }
      }

      return out;
    },
  };
}

export function cubicPoint(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

export function cubicTangent(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return 3 * u * u * (p1 - p0) + 6 * u * t * (p2 - p1) + 3 * t * t * (p3 - p2);
}

/**
 * Checks whether a cubic Bezier curve enters any obstacle box expanded by `clearance`.
 * Uses conservative Bezier control-polygon AABB broad-phase + optional spatial grid early-exit.
 */
export function findCurveObstacleHits(
  p0: LayoutPoint,
  c1: LayoutPoint,
  c2: LayoutPoint,
  p3: LayoutPoint,
  obstacles: ObstacleBox[],
  excludeIds: Set<string>,
  clearance = 24,
  samples = 24,
  spatialGrid?: ObstacleSpatialGrid,
): ObstacleBox[] {
  if (obstacles.length === 0) return [];

  const minX = Math.min(p0.x, c1.x, c2.x, p3.x);
  const maxX = Math.max(p0.x, c1.x, c2.x, p3.x);
  const minY = Math.min(p0.y, c1.y, c2.y, p3.y);
  const maxY = Math.max(p0.y, c1.y, c2.y, p3.y);

  let candidates: ObstacleBox[];
  if (spatialGrid) {
    candidates = spatialGrid.queryAABB(minX, minY, maxX, maxY, clearance, excludeIds);
  } else {
    candidates = [];
    for (let j = 0; j < obstacles.length; j += 1) {
      const box = obstacles[j];
      if (excludeIds.has(box.id)) continue;
      const hw = box.width / 2 + clearance;
      const hh = box.height / 2 + clearance;
      if (
        box.x + hw >= minX &&
        box.x - hw <= maxX &&
        box.y + hh >= minY &&
        box.y - hh <= maxY
      ) {
        candidates.push(box);
      }
    }
  }

  if (candidates.length === 0) return [];

  const hits = new Map<string, ObstacleBox>();
  for (let i = 1; i < samples; i += 1) {
    const t = 0.08 + ((0.92 - 0.08) * i) / samples;
    const x = cubicPoint(p0.x, c1.x, c2.x, p3.x, t);
    const y = cubicPoint(p0.y, c1.y, c2.y, p3.y, t);

    for (let j = 0; j < candidates.length; j += 1) {
      const box = candidates[j];
      if (hits.has(box.id)) continue;
      const halfW = box.width / 2 + clearance;
      const halfH = box.height / 2 + clearance;
      if (
        x >= box.x - halfW &&
        x <= box.x + halfW &&
        y >= box.y - halfH &&
        y <= box.y + halfH
      ) {
        hits.set(box.id, box);
      }
    }
  }

  return Array.from(hits.values());
}

function buildGeometry(
  p0: LayoutPoint,
  c1: LayoutPoint,
  c2: LayoutPoint,
  p3: LayoutPoint,
  avoidedObstacleIds: string[],
): RoutedRelationshipGeometry {
  const pointAt = (t: number): LayoutPoint => ({
    x: cubicPoint(p0.x, c1.x, c2.x, p3.x, t),
    y: cubicPoint(p0.y, c1.y, c2.y, p3.y, t),
  });
  const tangentAt = (t: number): number =>
    Math.atan2(
      cubicTangent(p0.y, c1.y, c2.y, p3.y, t),
      cubicTangent(p0.x, c1.x, c2.x, p3.x, t),
    );
  return {
    p0,
    c1,
    c2,
    p3,
    midPoint: pointAt(0.5),
    avoidedObstacleIds,
    pointAt,
    tangentAt,
  };
}

/**
 * Lightweight O(1) direct cubic Bezier arc used when adaptive degradation activates
 * on dense canvases (`N > 150` or `E > 250`).
 */
export function buildDirectBezierRelationship(
  source: ObstacleBox,
  target: ObstacleBox,
  curvatureOffset?: LayoutPoint,
): RoutedRelationshipGeometry {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const naturalDeflection = Math.min(60, dist * 0.18);
  const offX = curvatureOffset ? curvatureOffset.x : nx * naturalDeflection;
  const offY = curvatureOffset ? curvatureOffset.y : ny * naturalDeflection;
  const handleAnchor: LayoutPoint = {
    x: (source.x + target.x) / 2 + offX,
    y: (source.y + target.y) / 2 + offY,
  };
  const p0 = anchorOnCard(source, { width: source.width, height: source.height }, handleAnchor);
  const p3 = anchorOnCard(target, { width: target.width, height: target.height }, handleAnchor);
  const c1 = {
    x: p0.x + (p3.x - p0.x) * 0.25 + offX,
    y: p0.y + (p3.y - p0.y) * 0.25 + offY,
  };
  const c2 = {
    x: p0.x + (p3.x - p0.x) * 0.75 + offX,
    y: p0.y + (p3.y - p0.y) * 0.75 + offY,
  };
  return buildGeometry(p0, c1, c2, p3, []);
}

export interface BatchRouteEdgeInput {
  key: string;
  sourceId: string;
  targetId: string;
  curvatureOffset?: LayoutPoint;
}

export interface BatchRouteRelationshipsParams {
  edges: BatchRouteEdgeInput[];
  obstacles: ObstacleBox[];
  endpointById: Map<string, ObstacleBox>;
  clearance?: number;
  maxObstacleNodes?: number;
  maxObstacleEdges?: number;
}

export interface BatchRouteRelationshipsResult {
  map: Map<string, RoutedRelationshipGeometry>;
  degraded: boolean;
  routedCount: number;
  totalRelationshipEdges: number;
}

/**
 * Batch relationship router with spatial-grid broad-phase and Adaptive Degradation Guard.
 * Switches automatically to lightweight direct Bezier geometry when `N > 150` or `E > 250`.
 */
export function routeRelationshipsBatch({
  edges,
  obstacles,
  endpointById,
  clearance = 24,
  maxObstacleNodes = DENSE_ROUTING_MAX_NODES,
  maxObstacleEdges = DENSE_ROUTING_MAX_EDGES,
}: BatchRouteRelationshipsParams): BatchRouteRelationshipsResult {
  const map = new Map<string, RoutedRelationshipGeometry>();
  const totalRelationshipEdges = edges.length;
  if (totalRelationshipEdges === 0) {
    return { map, degraded: false, routedCount: 0, totalRelationshipEdges: 0 };
  }

  const degraded =
    obstacles.length > maxObstacleNodes || totalRelationshipEdges > maxObstacleEdges;

  if (degraded) {
    for (let i = 0; i < edges.length; i += 1) {
      const edge = edges[i];
      const sourceBox = endpointById.get(edge.sourceId);
      const targetBox = endpointById.get(edge.targetId);
      if (!sourceBox || !targetBox) continue;
      map.set(
        edge.key,
        buildDirectBezierRelationship(sourceBox, targetBox, edge.curvatureOffset),
      );
    }
    return { map, degraded: true, routedCount: map.size, totalRelationshipEdges };
  }

  const spatialGrid = createObstacleSpatialGrid(obstacles, clearance);
  for (let i = 0; i < edges.length; i += 1) {
    const edge = edges[i];
    const sourceBox = endpointById.get(edge.sourceId);
    const targetBox = endpointById.get(edge.targetId);
    if (!sourceBox || !targetBox) continue;
    map.set(
      edge.key,
      routeObstacleAvoidingRelationship({
        source: sourceBox,
        target: targetBox,
        obstacles,
        clearance,
        curvatureOffset: edge.curvatureOffset,
        spatialGrid,
      }),
    );
  }

  return { map, degraded: false, routedCount: map.size, totalRelationshipEdges };
}

/**
 * Computes a deterministic obstacle-avoiding cubic Bezier route between `source` and `target`.
 */
export function routeObstacleAvoidingRelationship({
  source,
  target,
  obstacles,
  clearance = 24,
  curvatureOffset,
  spatialGrid,
}: RouteRelationshipParams): RoutedRelationshipGeometry {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Normal perpendicular to segment source -> target
  const nx = -dy / dist;
  const ny = dx / dist;

  const naturalDeflection = Math.min(60, dist * 0.18);
  const manualShift = curvatureOffset ?? null;
  const excludeIds = new Set([source.id, target.id]);

  // Helper to evaluate a specific arc deflection along normal (or manual curvature offset)
  const makeControlPoints = (deflect: number, customOffset?: LayoutPoint | null) => {
    const offX = customOffset ? customOffset.x : nx * deflect;
    const offY = customOffset ? customOffset.y : ny * deflect;
    const handleAnchor: LayoutPoint = {
      x: (source.x + target.x) / 2 + offX,
      y: (source.y + target.y) / 2 + offY,
    };
    const p0 = anchorOnCard(source, { width: source.width, height: source.height }, handleAnchor);
    const p3 = anchorOnCard(target, { width: target.width, height: target.height }, handleAnchor);
    const c1 = {
      x: p0.x + (p3.x - p0.x) * 0.25 + offX,
      y: p0.y + (p3.y - p0.y) * 0.25 + offY,
    };
    const c2 = {
      x: p0.x + (p3.x - p0.x) * 0.75 + offX,
      y: p0.y + (p3.y - p0.y) * 0.75 + offY,
    };
    return { p0, c1, c2, p3 };
  };

  const initial = manualShift
    ? makeControlPoints(0, manualShift)
    : makeControlPoints(naturalDeflection, null);
  const initialHits = findCurveObstacleHits(
    initial.p0,
    initial.c1,
    initial.c2,
    initial.p3,
    obstacles,
    excludeIds,
    clearance,
    24,
    spatialGrid,
  );

  // Respect explicit user curvatureOffset or return when gentle natural arch is already clear
  if (manualShift || initialHits.length === 0) {
    const chord = makeControlPoints(0, { x: 0, y: 0 });
    const chordHits = manualShift
      ? []
      : findCurveObstacleHits(
          chord.p0,
          chord.c1,
          chord.c2,
          chord.p3,
          obstacles,
          excludeIds,
          clearance,
          24,
          spatialGrid,
        );
    const avoided = chordHits
      .filter(
        (box) =>
          !findCurveObstacleHits(
            initial.p0,
            initial.c1,
            initial.c2,
            initial.p3,
            [box],
            excludeIds,
            clearance,
          ).length,
      )
      .map((box) => box.id);
    return buildGeometry(initial.p0, initial.c1, initial.c2, initial.p3, avoided);
  }

  // Also check straight chord hits so `avoidedObstacleIds` records any straight-line blockers bypassed
  const maxObsSpan = initialHits.reduce(
    (acc, box) => Math.max(acc, Math.max(box.width, box.height)),
    40,
  );
  const baseRadius = Math.max(naturalDeflection + 32, maxObsSpan + clearance * 1.5);

  const multipliers = [1, -1, 1.8, -1.8, 2.6, -2.6, 3.6, -3.6, 5.0, -5.0, 6.8, -6.8];
  let bestCandidate = { ...initial, hits: initialHits };

  for (const m of multipliers) {
    const candidate = makeControlPoints(m * baseRadius, null);
    const hits = findCurveObstacleHits(
      candidate.p0,
      candidate.c1,
      candidate.c2,
      candidate.p3,
      obstacles,
      excludeIds,
      clearance,
      24,
      spatialGrid,
    );
    if (hits.length === 0) {
      return buildGeometry(
        candidate.p0,
        candidate.c1,
        candidate.c2,
        candidate.p3,
        initialHits.map((h) => h.id),
      );
    }
    if (hits.length < bestCandidate.hits.length) {
      bestCandidate = { ...candidate, hits };
    }
  }

  return buildGeometry(
    bestCandidate.p0,
    bestCandidate.c1,
    bestCandidate.c2,
    bestCandidate.p3,
    initialHits
      .filter((h) => !bestCandidate.hits.some((rem) => rem.id === h.id))
      .map((h) => h.id),
  );
}
