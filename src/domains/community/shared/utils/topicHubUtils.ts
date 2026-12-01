import type { CitationRelationType } from "@/domains/auth/shared/api/policyEngine";
import type { CrossVaultCitationRow } from "@/domains/community/shared/api/SocialWorksService";
import type { CommunityArtifactItem } from "@/domains/community/shared/utils/communityCatalogData";

export function toTopicSlug(raw?: string | null): string {
  return String(raw ?? "")
    .toLowerCase()
    .trim()
    .replace(/^topic:/i, "")
    .replace(/^#/, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatTopicTag(raw?: string | null): string {
  const slug = toTopicSlug(raw);
  return slug ? `topic:${slug}` : "";
}

export function parseTopicSearchToken(query: string): {
  topicTokenSlug: string | null;
  remainingText: string;
} {
  const trimmed = (query ?? "").trim();
  if (!trimmed) return { topicTokenSlug: null, remainingText: "" };
  const match = trimmed.match(/(?:^|\s)topic:([a-z0-9_-]+)/i);
  if (!match) return { topicTokenSlug: null, remainingText: trimmed };
  const topicTokenSlug = toTopicSlug(match[1]);
  const remainingText = trimmed.replace(match[0], " ").trim();
  return { topicTokenSlug: topicTokenSlug || null, remainingText };
}

export interface TopicHubClaimEntry {
  id: string;
  relationType: CitationRelationType;
  contextExcerpt: string;
  sourceWorkId: string;
  targetWorkId: string;
  sourceTitle: string;
  targetTitle: string;
  sourceAuthorHandle: string;
  targetAuthorHandle: string;
}

export interface TopicHubSummary {
  topicSlug: string;
  topicTag: string;
  workCount: number;
  authorCount: number;
  citationCount: number;
  countsByRelation: Record<CitationRelationType, number>;
  claims: TopicHubClaimEntry[];
}

export function buildTopicHubSummary(
  rawTopicSlug: string,
  worksInTopic: readonly CommunityArtifactItem[],
  allWorks: readonly CommunityArtifactItem[],
  citations: readonly CrossVaultCitationRow[],
): TopicHubSummary {
  const topicSlug = toTopicSlug(rawTopicSlug);
  const topicTag = formatTopicTag(topicSlug);
  const workById = new Map<string, CommunityArtifactItem>();
  for (const w of allWorks) {
    if (w.publishedWorkId) workById.set(w.publishedWorkId, w);
    workById.set(w.id, w);
  }
  const topicWorkIds = new Set<string>();
  const authors = new Set<string>();
  for (const w of worksInTopic) {
    if (w.publishedWorkId) topicWorkIds.add(w.publishedWorkId);
    topicWorkIds.add(w.id);
    if (w.authorHandle) authors.add(w.authorHandle.toLowerCase());
  }

  const countsByRelation: Record<CitationRelationType, number> = {
    supports: 0,
    refutes: 0,
    extends: 0,
    cites: 0,
  };

  const claims: TopicHubClaimEntry[] = [];
  const seenCitationIds = new Set<string>();

  for (const cit of citations) {
    if (seenCitationIds.has(cit.id)) continue;
    if (!topicWorkIds.has(cit.source_work_id) && !topicWorkIds.has(cit.target_work_id)) {
      continue;
    }
    seenCitationIds.add(cit.id);
    const rel = cit.relation_type;
    countsByRelation[rel] = (countsByRelation[rel] ?? 0) + 1;
    const src = workById.get(cit.source_work_id);
    const tgt = workById.get(cit.target_work_id);
    claims.push({
      id: cit.id,
      relationType: rel,
      contextExcerpt: cit.context_excerpt || "",
      sourceWorkId: cit.source_work_id,
      targetWorkId: cit.target_work_id,
      sourceTitle: src?.title ?? "Published Work",
      targetTitle: tgt?.title ?? "Referenced Work",
      sourceAuthorHandle: src?.authorHandle ?? "@author",
      targetAuthorHandle: tgt?.authorHandle ?? "@author",
    });
  }

  return {
    topicSlug,
    topicTag,
    workCount: worksInTopic.length,
    authorCount: authors.size,
    citationCount: claims.length,
    countsByRelation,
    claims,
  };
}
