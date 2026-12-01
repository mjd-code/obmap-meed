import type { MasteryTier } from "@/domains/auth/shared/api/policyEngine";
import type { LearnerProgressRow } from "@/domains/community/shared/api/SocialWorksService";
import type {
  CommunityArtifactItem,
  CommunityCitationRecord,
} from "@/domains/community/shared/utils/communityCatalogData";
import type { GraphData, Link, Node } from "@/domains/graph/shared/utils/graph.types";
import type { NoteRecord } from "@/types/collaboration";

export type VitalityBand = "vibrant" | "warm" | "dormant" | "cold";

export const VITALITY_PALETTE: Record<
  VitalityBand,
  { fillColor: string; borderColor: string }
> = {
  vibrant: { fillColor: "#10b981", borderColor: "#34d399" },
  warm: { fillColor: "#f59e0b", borderColor: "#fbbf24" },
  dormant: { fillColor: "#6366f1", borderColor: "#818cf8" },
  cold: { fillColor: "#64748b", borderColor: "#94a3b8" },
};

export const MASTERY_BASE_HALF_LIFE_DAYS: Record<MasteryTier, number> = {
  explored: 14,
  synthesized: 30,
  applied: 60,
};

export const MASTERY_BASE_NODE_VAL: Record<MasteryTier, number> = {
  explored: 6,
  synthesized: 10,
  applied: 15,
};

export interface VitalityComputation {
  score: number;
  band: VitalityBand;
  halfLifeDays: number;
  elapsedDays: number;
  fillColor: string;
  borderColor: string;
}

export interface SkillConstellationNodeMetric {
  nodeId: string;
  label: string;
  masteryTier: MasteryTier;
  vitalityBand: VitalityBand;
  vitalityScore: number;
  halfLifeDays: number;
  nodeSize: number;
  incomingCitationsCount: number;
  fillColor: string;
}

export interface SkillConstellationResult {
  graph: GraphData;
  nodeMetrics: Record<string, SkillConstellationNodeMetric>;
  summary: {
    totalNodes: number;
    byMastery: Record<MasteryTier, number>;
    byVitality: Record<VitalityBand, number>;
  };
}

/**
 * Pure non-destructive memory & knowledge Vitality decay ($H_{\text{eff}}$),
 * scaling base half-life by mastery depth and real citation/reinforcement signals (`ADR-0032`).
 */
export function computeNodeVitality(input: {
  masteryTier: MasteryTier;
  lastReinforcedAt?: string | number | Date | null;
  now?: Date;
  incomingCitationsCount?: number;
  reinforcementCount?: number;
}): VitalityComputation {
  const nowMs = (input.now ?? new Date()).getTime();
  let elapsedDays = 30;
  if (input.lastReinforcedAt !== null && input.lastReinforcedAt !== undefined && input.lastReinforcedAt !== "") {
    const parsedMs =
      input.lastReinforcedAt instanceof Date
        ? input.lastReinforcedAt.getTime()
        : typeof input.lastReinforcedAt === "number"
          ? input.lastReinforcedAt
          : Date.parse(String(input.lastReinforcedAt));
    if (Number.isFinite(parsedMs)) {
      elapsedDays = Math.max(0, (nowMs - parsedMs) / 86_400_000);
    }
  }

  const citBoost = Math.max(0, input.incomingCitationsCount ?? 0);
  const reinBoost = Math.max(0, input.reinforcementCount ?? 0);
  const effectiveMultiplier = 1 + 0.25 * Math.min(8, citBoost + reinBoost);
  const rawHalfLife = MASTERY_BASE_HALF_LIFE_DAYS[input.masteryTier] * effectiveMultiplier;

  const score = Math.max(0, Math.min(1, Math.pow(0.5, elapsedDays / rawHalfLife)));
  const band: VitalityBand =
    score >= 0.75
      ? "vibrant"
      : score >= 0.45
        ? "warm"
        : score >= 0.2
          ? "dormant"
          : "cold";

  const palette = VITALITY_PALETTE[band];
  return {
    score,
    band,
    halfLifeDays: Number(rawHalfLife.toFixed(1)),
    elapsedDays: Number(elapsedDays.toFixed(1)),
    fillColor: palette.fillColor,
    borderColor: palette.borderColor,
  };
}

function getEndpointId(ep: string | Node): string {
  return typeof ep === "string" ? ep : ep.id;
}

function resolveNodeMastery(params: {
  node: Node;
  note: NoteRecord | undefined;
  workMatch: CommunityArtifactItem | undefined;
  progressByKey: ReadonlyMap<string, LearnerProgressRow>;
  incomingCitationsCount: number;
}): { masteryTier: MasteryTier; reinforcedAt: string | null } {
  const keys = [
    params.node.id,
    params.note?.slug,
    params.workMatch?.publishedWorkId,
    params.workMatch?.leadNoteSlug,
  ]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.toLowerCase());

  for (const k of keys) {
    const prog = params.progressByKey.get(k);
    if (prog) {
      // Evidence-Gated rule: applied only allowed when artifact_work_id is linked
      const tier: MasteryTier =
        prog.mastery_tier === "applied" && prog.artifact_work_id
          ? "applied"
          : prog.mastery_tier === "synthesized" || prog.mastery_tier === "applied"
            ? "synthesized"
            : "explored";
      return { masteryTier: tier, reinforcedAt: prog.last_reinforced_at || prog.updated_at || null };
    }
  }

  if (params.incomingCitationsCount > 0 && params.workMatch?.publishedWorkId) {
    return { masteryTier: "applied", reinforcedAt: params.note?.updated_at ?? null };
  }

  const stage = String(
    (params.note?.frontmatter as Record<string, unknown> | null)?.epistemic_status ??
      params.workMatch?.epistemicStatus ??
      "",
  ).toLowerCase();
  if (params.workMatch || stage === "evergreen" || stage === "published" || (params.note?.content?.length ?? 0) > 240) {
    return { masteryTier: "synthesized", reinforcedAt: params.note?.updated_at ?? null };
  }

  return { masteryTier: "explored", reinforcedAt: params.note?.updated_at ?? null };
}

/**
 * Projects real Mastery Tier -> node size and real Vitality ($H_{\text{eff}}$) -> node color
 * onto the Scholar Constellation `GraphData` without touching `.md` files.
 */
export function buildSkillConstellationData(params: {
  constellationGraph: GraphData;
  constellationNotes: readonly NoteRecord[];
  works: readonly CommunityArtifactItem[];
  citations: readonly CommunityCitationRecord[];
  learnerProgress: readonly LearnerProgressRow[];
  now?: Date;
}): SkillConstellationResult {
  const noteById = new Map<string, NoteRecord>(
    params.constellationNotes.map((n) => [n.id, n]),
  );
  const workBySlugOrId = new Map<string, CommunityArtifactItem>();
  for (const w of params.works) {
    if (w.publishedWorkId) workBySlugOrId.set(w.publishedWorkId.toLowerCase(), w);
    if (w.leadNoteSlug) workBySlugOrId.set(w.leadNoteSlug.toLowerCase(), w);
    workBySlugOrId.set(w.title.toLowerCase(), w);
  }

  const progressByKey = new Map<string, LearnerProgressRow>();
  for (const p of params.learnerProgress) {
    progressByKey.set(p.unit_slug.toLowerCase(), p);
    if (p.artifact_work_id) progressByKey.set(p.artifact_work_id.toLowerCase(), p);
  }

  const incomingCitByTarget = new Map<string, number>();
  for (const cit of params.citations) {
    if (cit.direction !== "incoming") continue;
    const keys = [cit.noteTitle, cit.targetWorkTitle, cit.vaultSlug]
      .filter((v): v is string => Boolean(v))
      .map((v) => v.toLowerCase());
    for (const k of keys) {
      incomingCitByTarget.set(k, (incomingCitByTarget.get(k) ?? 0) + 1);
    }
  }

  const baseNodes: Node[] =
    params.constellationGraph.nodes.length > 0
      ? params.constellationGraph.nodes
      : params.works.slice(0, 12).map((w) => ({
          id: w.publishedWorkId || w.id,
          name: w.title,
          content: w.markdownPreview,
          type: "file",
          parentId: null,
          depth: 0,
          tags: w.topic ? [w.topic] : [],
        }));

  const degreeMap = new Map<string, number>();
  const baseLinks: Link[] = [...params.constellationGraph.links];
  for (const l of baseLinks) {
    const s = getEndpointId(l.source);
    const t = getEndpointId(l.target);
    degreeMap.set(s, (degreeMap.get(s) ?? 0) + 1);
    degreeMap.set(t, (degreeMap.get(t) ?? 0) + 1);
  }

  const byMastery: Record<MasteryTier, number> = { explored: 0, synthesized: 0, applied: 0 };
  const byVitality: Record<VitalityBand, number> = { vibrant: 0, warm: 0, dormant: 0, cold: 0 };
  const nodeMetrics: Record<string, SkillConstellationNodeMetric> = {};

  const styledNodes: Array<Node & { val?: number }> = baseNodes.map((node) => {
    const note = noteById.get(node.id);
    const workMatch =
      workBySlugOrId.get(node.id.toLowerCase()) ??
      (note?.slug ? workBySlugOrId.get(note.slug.toLowerCase()) : undefined) ??
      workBySlugOrId.get(node.name.toLowerCase());

    const incomingCitationsCount =
      incomingCitByTarget.get(node.name.toLowerCase()) ??
      (note?.title ? incomingCitByTarget.get(note.title.toLowerCase()) : undefined) ??
      0;

    const { masteryTier, reinforcedAt } = resolveNodeMastery({
      node,
      note,
      workMatch,
      progressByKey,
      incomingCitationsCount,
    });

    const degree = degreeMap.get(node.id) ?? 0;
    const vitality = computeNodeVitality({
      masteryTier,
      lastReinforcedAt: reinforcedAt,
      now: params.now,
      incomingCitationsCount,
      reinforcementCount: Math.min(4, degree),
    });

    const nodeSize = Math.min(19, MASTERY_BASE_NODE_VAL[masteryTier] + Math.min(4, degree * 0.75));
    byMastery[masteryTier] += 1;
    byVitality[vitality.band] += 1;

    nodeMetrics[node.id] = {
      nodeId: node.id,
      label: node.name,
      masteryTier,
      vitalityBand: vitality.band,
      vitalityScore: vitality.score,
      halfLifeDays: vitality.halfLifeDays,
      nodeSize,
      incomingCitationsCount,
      fillColor: vitality.fillColor,
    };

    return {
      ...node,
      val: nodeSize,
      styleOverride: {
        ...node.styleOverride,
        fillColor: vitality.fillColor,
        borderColor: vitality.borderColor,
        fontWeight: masteryTier === "applied" ? "bold" : "medium",
      },
    };
  });

  // Project real semantic citation edges between matching nodes when not already linked
  const existingEdgeKeys = new Set<string>(
    baseLinks.map((l) => `${getEndpointId(l.source)}=>${getEndpointId(l.target)}`),
  );
  const nodeIdByTitleLower = new Map<string, string>();
  for (const n of styledNodes) {
    nodeIdByTitleLower.set(n.name.toLowerCase(), n.id);
    const note = noteById.get(n.id);
    if (note?.slug) nodeIdByTitleLower.set(note.slug.toLowerCase(), n.id);
  }
  for (const cit of params.citations) {
    const srcTitle = (cit.sourceWorkTitle || cit.noteTitle || "").toLowerCase();
    const tgtTitle = (cit.targetWorkTitle || cit.vaultSlug || "").toLowerCase();
    const srcId = srcTitle ? nodeIdByTitleLower.get(srcTitle) : undefined;
    const tgtId = tgtTitle ? nodeIdByTitleLower.get(tgtTitle) : undefined;
    if (!srcId || !tgtId || srcId === tgtId) continue;
    const edgeKey = `${srcId}=>${tgtId}`;
    if (!existingEdgeKeys.has(edgeKey)) {
      existingEdgeKeys.add(edgeKey);
      baseLinks.push({ source: srcId, target: tgtId, type: "semantic" });
    }
  }

  return {
    graph: {
      nodes: styledNodes,
      links: baseLinks,
    },
    nodeMetrics,
    summary: {
      totalNodes: styledNodes.length,
      byMastery,
      byVitality,
    },
  };
}
