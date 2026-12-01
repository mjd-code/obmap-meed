import {
  VITALITY_PALETTE,
  type VitalityBand,
} from '@/domains/community/shared/utils/skillConstellationEngine';

export type QuickRecallRating = 'hazy' | 'clear' | 'crystal_clear';
export type RecallCardKind = 'qa' | 'cloze';

export interface RecallCard {
  id: string;
  nodeId: string;
  kind: RecallCardKind;
  prompt: string;
  answer: string;
  lineIndex: number;
}

export interface CardReviewSchedule {
  cardId: string;
  nodeId: string;
  easeFactor: number;
  stabilityDays: number;
  intervalDays: number;
  repetitions: number;
  totalReviews: number;
  lapses: number;
  lastRating: QuickRecallRating;
  lastReviewedAt: string;
  dueAt: string;
}

export interface RecallVitalitySnapshot {
  score: number;
  band: VitalityBand;
  halfLifeDays: number;
  elapsedDays: number;
  reviewedCardsCount: number;
  dueCardsCount: number;
  fillColor: string;
  borderColor: string;
}

const RESERVED_TEMPLATE_VARS = new Set(['title', 'date', 'mode', 'author']);

function stableHashHex(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function stripFrontmatterWithOffset(markdown: string): { lines: string[]; lineOffset: number } {
  const allLines = (markdown || '').split(/\r?\n/);
  if (allLines[0]?.trim() !== '---') {
    return { lines: allLines, lineOffset: 0 };
  }
  for (let i = 1; i < allLines.length; i += 1) {
    if (allLines[i]?.trim() === '---') {
      return { lines: allLines.slice(i + 1), lineOffset: i + 1 };
    }
  }
  return { lines: allLines, lineOffset: 0 };
}

/**
 * Pure read-only parser for `Q :: A` and `{{cloze}}` recall cards inside Markdown notes.
 * Ignores YAML frontmatter, fenced code blocks, URLs, and template variables (`{{title}}`, etc.).
 */
export function extractRecallCardsFromMarkdown(
  nodeId: string,
  markdown: string,
): RecallCard[] {
  const { lines, lineOffset } = stripFrontmatterWithOffset(markdown);
  const cards: RecallCard[] = [];
  const seenIds = new Set<string>();
  let inFence = false;

  const pushUnique = (kind: RecallCardKind, prompt: string, answer: string, lineIndex: number) => {
    const cleanPrompt = prompt.trim();
    const cleanAnswer = answer.trim();
    if (!cleanPrompt || !cleanAnswer) return;
    const baseId = `${nodeId}:${kind}:${stableHashHex(`${cleanPrompt}=>${cleanAnswer}`)}`;
    let uniqueId = baseId;
    let suffix = 1;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${baseId}:${suffix}`;
      suffix += 1;
    }
    seenIds.add(uniqueId);
    cards.push({
      id: uniqueId,
      nodeId,
      kind,
      prompt: cleanPrompt,
      answer: cleanAnswer,
      lineIndex,
    });
  };

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i] ?? '';
    const trimmed = rawLine.trim();
    if (/^(```|~~~)/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !trimmed) continue;

    // 1. Cloze deletions: `{{c1::answer}}` or `{{answer}}` (skipping `{{title|date|mode|author}}`)
    const lineWithoutInlineCode = trimmed.replace(/`[^`]*`/g, '');
    const clozeRegex = /\{\{(?:c\d+::)?([^{}]+?)\}\}/gi;
    let hasClozeOnLine = false;
    let clozeMatch: RegExpExecArray | null;
    while ((clozeMatch = clozeRegex.exec(lineWithoutInlineCode)) !== null) {
      const inner = clozeMatch[1]?.trim() ?? '';
      const hasExplicitPrefix = /^\{\{c\d+::/i.test(clozeMatch[0]);
      if (!inner) continue;
      if (!hasExplicitPrefix && RESERVED_TEMPLATE_VARS.has(inner.toLowerCase())) continue;

      hasClozeOnLine = true;
      const before = trimmed.slice(0, clozeMatch.index);
      const after = trimmed.slice(clozeMatch.index + clozeMatch[0].length);
      const masked = `${before}[...]${after}`.replace(/\{\{(?:c\d+::)?([^{}]+?)\}\}/gi, '$1');
      pushUnique('cloze', masked, inner, lineOffset + i + 1);
    }

    // 2. Question :: Answer on a single line (skip URLs & lines already dominated by inline code)
    if (!hasClozeOnLine) {
      const qaIdx = lineWithoutInlineCode.indexOf('::');
      if (qaIdx > 0) {
        const left = lineWithoutInlineCode
          .slice(0, qaIdx)
          .replace(/^[-*+]\s+/, '')
          .trim();
        const right = lineWithoutInlineCode.slice(qaIdx + 2).trim();
        if (left && right && !/^https?:$/i.test(left)) {
          pushUnique('qa', left, right, lineOffset + i + 1);
        }
      }
    }
  }

  return cards;
}

/**
 * Pure FSRS/SM-2 hybrid scheduler stored strictly in Scope C (`SidraAssetsDB`).
 * Preserves history across `hazy | clear | crystal_clear` without ever mutating `.md`.
 */
export function scheduleNextReview(
  prev: CardReviewSchedule | undefined,
  rating: QuickRecallRating,
  cardMeta?: Pick<RecallCard, 'id' | 'nodeId'>,
  now: Date = new Date(),
): CardReviewSchedule {
  const cardId = prev?.cardId ?? cardMeta?.id ?? 'unknown-card';
  const nodeId = prev?.nodeId ?? cardMeta?.nodeId ?? 'unknown-node';
  const prevEase = prev?.easeFactor ?? 2.35;
  const prevStability = prev?.stabilityDays ?? 2;
  const prevInterval = prev?.intervalDays ?? 0;
  const prevReps = prev?.repetitions ?? 0;
  const prevTotal = prev?.totalReviews ?? 0;
  const prevLapses = prev?.lapses ?? 0;

  let nextEase = prevEase;
  let nextStability = prevStability;
  let nextInterval = prevInterval;
  let nextReps = prevReps;
  let nextLapses = prevLapses;

  if (rating === 'hazy') {
    nextEase = Math.max(1.3, Number((prevEase - 0.15).toFixed(2)));
    nextStability = Math.max(1, Number((prevStability * 0.65).toFixed(2)));
    nextInterval = 1;
    nextReps = 0;
    nextLapses = prevLapses + 1;
  } else if (rating === 'clear') {
    nextEase = Math.min(2.8, Number((prevEase + 0.05).toFixed(2)));
    nextReps = prevReps + 1;
    nextInterval = prevInterval <= 0 ? 3 : Math.max(3, Math.round(prevInterval * nextEase));
    nextStability = Math.max(nextInterval, Number((prevStability * 1.65).toFixed(2)));
  } else {
    nextEase = Math.min(3.0, Number((prevEase + 0.15).toFixed(2)));
    nextReps = prevReps + 1;
    nextInterval =
      prevInterval <= 0 ? 6 : Math.max(6, Math.round(prevInterval * (nextEase + 0.35)));
    nextStability = Math.max(nextInterval, Number((prevStability * 2.25).toFixed(2)));
  }

  const reviewedMs = now.getTime();
  const dueMs = reviewedMs + nextInterval * 86_400_000;

  return {
    cardId,
    nodeId,
    easeFactor: nextEase,
    stabilityDays: nextStability,
    intervalDays: nextInterval,
    repetitions: nextReps,
    totalReviews: prevTotal + 1,
    lapses: nextLapses,
    lastRating: rating,
    lastReviewedAt: new Date(reviewedMs).toISOString(),
    dueAt: new Date(dueMs).toISOString(),
  };
}

export function isCardDue(
  schedule: CardReviewSchedule | undefined,
  now: Date = new Date(),
): boolean {
  if (!schedule) return true;
  const dueMs = Date.parse(schedule.dueAt);
  if (!Number.isFinite(dueMs)) return true;
  return dueMs <= now.getTime();
}

export function selectDueCards(
  cards: RecallCard[],
  schedules: Record<string, CardReviewSchedule>,
  now: Date = new Date(),
  maxCards = 5,
): RecallCard[] {
  const due = cards.filter((card) => isCardDue(schedules[card.id], now));
  due.sort((a, b) => {
    const schedA = schedules[a.id];
    const schedB = schedules[b.id];
    if (!schedA && !schedB) return a.lineIndex - b.lineIndex;
    if (!schedA) return -1;
    if (!schedB) return 1;
    return Date.parse(schedA.dueAt) - Date.parse(schedB.dueAt);
  });
  return due.slice(0, Math.max(1, maxCards));
}

/**
 * Pure Vitality Decay ($H_{\text{eff}}$) aligned with `skillConstellationEngine.ts`:
 * `Vibrant >= 0.75`, `Warm >= 0.45`, `Dormant >= 0.20`, `Cold < 0.20`.
 * Never mutates `.md` files or deletes learner history.
 */
export function computeRecallVitality(input: {
  schedules: CardReviewSchedule[];
  baseHalfLifeDays?: number;
  incomingCitationsCount?: number;
  now?: Date;
}): RecallVitalitySnapshot {
  const now = input.now ?? new Date();
  const schedules = input.schedules;
  if (schedules.length === 0) {
    return {
      score: 0,
      band: 'cold',
      halfLifeDays: input.baseHalfLifeDays ?? 21,
      elapsedDays: 0,
      reviewedCardsCount: 0,
      dueCardsCount: 0,
      ...VITALITY_PALETTE.cold,
    };
  }

  let latestReviewMs = 0;
  let sumStability = 0;
  let totalReviews = 0;
  let dueCardsCount = 0;

  for (const sched of schedules) {
    const parsedMs = Date.parse(sched.lastReviewedAt);
    if (Number.isFinite(parsedMs) && parsedMs > latestReviewMs) {
      latestReviewMs = parsedMs;
    }
    sumStability += Math.max(1, sched.stabilityDays);
    totalReviews += Math.max(0, sched.totalReviews);
    if (isCardDue(sched, now)) {
      dueCardsCount += 1;
    }
  }

  const avgStability = sumStability / schedules.length;
  const baseHalfLife = Math.max(7, input.baseHalfLifeDays ?? Math.max(14, avgStability * 1.4));
  const citBoost = Math.max(0, input.incomingCitationsCount ?? 0);
  const effectiveMultiplier = 1 + 0.25 * Math.min(8, citBoost + totalReviews);
  const halfLifeDays = Number((baseHalfLife * effectiveMultiplier).toFixed(2));
  const elapsedDays =
    latestReviewMs > 0
      ? Number(Math.max(0, (now.getTime() - latestReviewMs) / 86_400_000).toFixed(2))
      : 30;

  const score = Number(
    Math.max(0, Math.min(1, Math.pow(0.5, elapsedDays / halfLifeDays))).toFixed(4),
  );
  const band: VitalityBand =
    score >= 0.75
      ? 'vibrant'
      : score >= 0.45
        ? 'warm'
        : score >= 0.2
          ? 'dormant'
          : 'cold';

  return {
    score,
    band,
    halfLifeDays,
    elapsedDays,
    reviewedCardsCount: schedules.length,
    dueCardsCount,
    ...VITALITY_PALETTE[band],
  };
}
