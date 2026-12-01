import type { SparkIntent } from "@/domains/auth/shared/api/policyEngine";
import type { WorkSparkRow } from "@/domains/community/shared/api/SocialWorksService";

export const SPARK_INTENTS: readonly SparkIntent[] = [
  "clear_explanation",
  "novel_connection",
  "alternative_perspective",
  "resource_tip",
];

export interface LocalContextualSpark {
  intent: SparkIntent;
  targetNoteSlug?: string | null;
  noteExcerpt?: string | null;
  createdAt: string;
}

export interface SparkExcerptItem {
  id: string;
  sparkIntent: SparkIntent;
  targetNoteSlug: string | null;
  noteExcerpt: string;
  createdAt: string;
}

export interface SparkBreakdownSummary {
  totalCount: number;
  countsByIntent: Record<SparkIntent, number>;
  viewerIntents: SparkIntent[];
  recentExcerpts: SparkExcerptItem[];
}

/** Normalizes and bounds optional contextual spark excerpts (`<= 240` chars). */
export function sanitizeSparkExcerpt(raw?: string | null): string | null {
  const cleaned = String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  return cleaned.slice(0, 240);
}

/**
 * Summarizes real Contextual Sparks across DB rows and viewer local fallback state,
 * enforcing `(user_id, work_id, spark_intent)` deduplication so totals never inflate.
 */
export function summarizeWorkSparks(
  dbSparks: readonly WorkSparkRow[],
  viewerUserId?: string | null,
  localSparks?: readonly LocalContextualSpark[],
): SparkBreakdownSummary {
  const countsByIntent: Record<SparkIntent, number> = {
    clear_explanation: 0,
    novel_connection: 0,
    alternative_perspective: 0,
    resource_tip: 0,
  };

  const deduped = new Map<
    string,
    {
      id: string;
      userKey: string;
      sparkIntent: SparkIntent;
      targetNoteSlug: string | null;
      noteExcerpt: string | null;
      createdAt: string;
    }
  >();

  for (const row of dbSparks) {
    if (!SPARK_INTENTS.includes(row.spark_intent)) continue;
    const key = `${row.user_id}:${row.spark_intent}`;
    deduped.set(key, {
      id: row.id,
      userKey: row.user_id,
      sparkIntent: row.spark_intent,
      targetNoteSlug: row.target_note_slug ?? null,
      noteExcerpt: sanitizeSparkExcerpt(row.note_excerpt),
      createdAt: row.created_at,
    });
  }

  const viewerKey = viewerUserId || "local-viewer";
  if (localSparks) {
    for (const local of localSparks) {
      if (!SPARK_INTENTS.includes(local.intent)) continue;
      const key = `${viewerKey}:${local.intent}`;
      if (!deduped.has(key)) {
        deduped.set(key, {
          id: `local-${local.intent}`,
          userKey: viewerKey,
          sparkIntent: local.intent,
          targetNoteSlug: local.targetNoteSlug ?? null,
          noteExcerpt: sanitizeSparkExcerpt(local.noteExcerpt),
          createdAt: local.createdAt,
        });
      }
    }
  }

  const viewerIntentSet = new Set<SparkIntent>();
  const excerpts: SparkExcerptItem[] = [];

  for (const entry of deduped.values()) {
    countsByIntent[entry.sparkIntent] += 1;
    if (entry.userKey === viewerKey) {
      viewerIntentSet.add(entry.sparkIntent);
    }
    if (entry.noteExcerpt) {
      excerpts.push({
        id: entry.id,
        sparkIntent: entry.sparkIntent,
        targetNoteSlug: entry.targetNoteSlug,
        noteExcerpt: entry.noteExcerpt,
        createdAt: entry.createdAt,
      });
    }
  }

  excerpts.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return {
    totalCount: deduped.size,
    countsByIntent,
    viewerIntents: SPARK_INTENTS.filter((i) => viewerIntentSet.has(i)),
    recentExcerpts: excerpts.slice(0, 8),
  };
}
