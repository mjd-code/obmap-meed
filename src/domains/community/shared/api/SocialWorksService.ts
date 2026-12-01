import { supabase } from "@/global/api/supabaseClient";
import { isMissingColumnOrSchemaError } from "@/global/api/supabaseSchemaFallback";
import type { Database, Json } from "@/global/api/supabaseTypes";
import {
  deriveMentorStatus,
  validateEvidenceGatedMasteryTransition,
  type CitationRelationType,
  type DerivedMentorStatus,
  type EnrollmentSlotStatus,
  type ForkMode,
  type MasteryTier,
  type MasteryVerificationSource,
  type PublicFormat,
  type SparkIntent,
} from "@/domains/auth/shared/api/policyEngine";
import { computeSha256Hex } from "@/domains/vault/shared/api/SidraAssetsDB";
import type { PublishedWorkScope, VaultVisibility } from "@/types/collaboration";

export type PublishedWorkRow = Database["public"]["Tables"]["published_works"]["Row"];
export type CrossVaultCitationRow = Database["public"]["Tables"]["cross_vault_citations"]["Row"];
export type CourseEnrollmentRow = Database["public"]["Tables"]["course_enrollments"]["Row"];
export type LearnerProgressRow = Database["public"]["Tables"]["learner_progress"]["Row"];
export type WorkSparkRow = Database["public"]["Tables"]["work_sparks"]["Row"];
export type VaultForkRow = Database["public"]["Tables"]["vault_forks"]["Row"];

type Fase4TableKey =
  | "published_works"
  | "cross_vault_citations"
  | "course_enrollments"
  | "learner_progress"
  | "work_sparks"
  | "vault_forks"
  | "user_follows"
  | "learner_mentor_status";

const tableAvailability: Partial<Record<Fase4TableKey, boolean>> = {};

export function resetSocialWorksSchemaCache(): void {
  for (const key of Object.keys(tableAvailability) as Fase4TableKey[]) {
    delete tableAvailability[key];
  }
}

function isUnavailable(table: Fase4TableKey): boolean {
  return tableAvailability[table] === false;
}

function markTableResult(table: Fase4TableKey, error: unknown): boolean {
  if (!error) {
    tableAvailability[table] = true;
    return false;
  }
  if (isMissingColumnOrSchemaError(error as { code?: string; message?: string })) {
    tableAvailability[table] = false;
    return true;
  }
  return false;
}

export interface PublishWorkSnapshotInput {
  authorId: string;
  vaultId: string;
  rootNoteId?: string | null;
  slug: string;
  title: string;
  excerpt?: string | null;
  publicFormat: PublicFormat;
  topic?: string | null;
  visibility?: VaultVisibility;
  license?: string;
  allowCitation?: boolean;
  allowFork?: boolean;
  workScope?: PublishedWorkScope;
  curriculumSourceWorkId?: string | null;
  snapshotPayload: Record<string, unknown>;
}

export interface PublishWorkSnapshotResult {
  work: PublishedWorkRow | null;
  schemaUnavailable?: boolean;
  error?: string;
}

export interface UpsertLearnerProgressInput {
  actorUserId: string;
  isSuperadmin?: boolean;
  accountStatus?: "pending_approval" | "approved" | "suspended" | "active" | null;
  learnerUserId: string;
  courseWorkId: string;
  courseAuthorId?: string | null;
  unitSlug: string;
  masteryTier: MasteryTier | string;
  artifactWorkId?: string | null;
  verificationSource: MasteryVerificationSource;
}

export interface WorkCountsResult {
  sparksByWorkId: Map<string, number> | null;
  forksByWorkId: Map<string, number> | null;
}

export class SocialWorksService {
  /**
   * Computes deterministic SHA-256 and appends an immutable `version_number`
   * snapshot row into `public.published_works` (`?v=N`).
   */
  static async publishWorkSnapshot(
    input: PublishWorkSnapshotInput,
  ): Promise<PublishWorkSnapshotResult> {
    if (isUnavailable("published_works")) {
      return { work: null, schemaUnavailable: true, error: "published_works schema unavailable" };
    }

    const cleanSlug = input.slug.trim().toLowerCase();
    const cleanTitle = input.title.trim() || "Untitled Work";
    const serializedForHash = JSON.stringify({
      title: cleanTitle,
      excerpt: input.excerpt ?? "",
      publicFormat: input.publicFormat,
      topic: input.topic ?? "",
      snapshotPayload: input.snapshotPayload ?? {},
    });
    const contentSha256 = await computeSha256Hex(serializedForHash);

    const { data: latestRow, error: latestErr } = await supabase
      .from("published_works")
      .select("version_number")
      .eq("vault_id", input.vaultId)
      .eq("slug", cleanSlug)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (markTableResult("published_works", latestErr)) {
      return { work: null, schemaUnavailable: true, error: latestErr?.message };
    }
    if (latestErr) {
      return { work: null, error: latestErr.message };
    }

    const nextVersion =
      typeof (latestRow as { version_number?: number } | null)?.version_number === "number"
        ? ((latestRow as { version_number: number }).version_number + 1)
        : 1;

    const nowIso = new Date().toISOString();
    const basePayload = {
      author_id: input.authorId,
      vault_id: input.vaultId,
      root_note_id: input.rootNoteId ?? null,
      slug: cleanSlug,
      title: cleanTitle,
      excerpt: input.excerpt ?? null,
      public_format: input.publicFormat,
      topic: input.topic?.trim() || null,
      visibility: input.visibility ?? "public_listed",
      license: input.license?.trim() || "CC BY-SA 4.0",
      allow_citation: input.allowCitation ?? true,
      allow_fork: input.allowFork ?? true,
      version_number: nextVersion,
      content_sha256: contentSha256,
      curriculum_source_work_id: input.curriculumSourceWorkId ?? null,
      snapshot_payload: input.snapshotPayload as Json,
      published_at: nowIso,
    };

    let { data, error } = await supabase
      .from("published_works")
      .insert({ ...basePayload, work_scope: input.workScope ?? "vault" })
      .select("*")
      .single();

    if (
      error &&
      isMissingColumnOrSchemaError(error) &&
      (/work_scope/i.test(error.message ?? "") ||
        error.code === "42703" ||
        error.code === "PGRST204")
    ) {
      const retry = await supabase
        .from("published_works")
        .insert(basePayload)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (markTableResult("published_works", error)) {
      return { work: null, schemaUnavailable: true, error: error?.message };
    }
    if (error || !data) {
      return { work: null, error: error?.message ?? "Failed to publish snapshot" };
    }

    return { work: data as PublishedWorkRow };
  }

  /** Lists works from `public.published_works`, collapsing to latest `?v=N` per `(vault_id, slug)` by default. */
  static async listPublishedWorks(opts: {
    visibility?: VaultVisibility | "public_any";
    authorId?: string;
    vaultId?: string;
    publicFormat?: PublicFormat;
    topic?: string;
    latestOnly?: boolean;
    limit?: number;
  } = {}): Promise<PublishedWorkRow[]> {
    if (isUnavailable("published_works")) return [];

    let query = supabase
      .from("published_works")
      .select("*")
      .order("version_number", { ascending: false })
      .order("published_at", { ascending: false });

    if (opts.visibility === "public_any") {
      query = query.in("visibility", ["public_listed", "public_unlisted"]);
    } else if (opts.visibility) {
      query = query.eq("visibility", opts.visibility);
    }
    if (opts.authorId) query = query.eq("author_id", opts.authorId);
    if (opts.vaultId) query = query.eq("vault_id", opts.vaultId);
    if (opts.publicFormat) query = query.eq("public_format", opts.publicFormat);
    if (opts.topic) query = query.ilike("topic", opts.topic);

    const { data, error } = await query.limit(opts.limit ?? 100);
    if (markTableResult("published_works", error) || error || !Array.isArray(data)) {
      return [];
    }

    const rows = data as PublishedWorkRow[];
    if (opts.latestOnly === false) return rows;

    const latestByKey = new Map<string, PublishedWorkRow>();
    for (const row of rows) {
      const key = `${row.vault_id}::${row.slug}`;
      const existing = latestByKey.get(key);
      if (!existing || row.version_number > existing.version_number) {
        latestByKey.set(key, row);
      }
    }
    return Array.from(latestByKey.values());
  }

  /** Resolves an immutable snapshot (`?v=N`) or latest published snapshot for `(vaultId, slug)`. */
  static async getPublishedWorkVersion(params: {
    vaultId: string;
    slug?: string;
    versionNumber?: number | null;
  }): Promise<PublishedWorkRow | null> {
    if (isUnavailable("published_works")) return null;

    let query = supabase
      .from("published_works")
      .select("*")
      .eq("vault_id", params.vaultId);

    if (params.slug) {
      query = query.eq("slug", params.slug);
    }
    if (typeof params.versionNumber === "number" && params.versionNumber >= 1) {
      query = query.eq("version_number", params.versionNumber);
    } else {
      query = query.order("version_number", { ascending: false });
    }

    const { data, error } = await query.limit(1).maybeSingle();
    if (markTableResult("published_works", error) || error || !data) {
      return null;
    }
    return data as PublishedWorkRow;
  }

  /** Lists semantic cross-vault citations by source, target, or batch work IDs. */
  static async listWorkCitations(opts: {
    sourceWorkId?: string;
    targetWorkId?: string;
    workIds?: string[];
  } = {}): Promise<CrossVaultCitationRow[]> {
    if (isUnavailable("cross_vault_citations")) return [];

    const runQuery = async (column: "source_work_id" | "target_work_id", ids: string[]) => {
      if (ids.length === 0) return [];
      const q =
        ids.length === 1
          ? supabase.from("cross_vault_citations").select("*").eq(column, ids[0])
          : supabase.from("cross_vault_citations").select("*").in(column, ids);
      const { data, error } = await q.order("created_at", { ascending: false }).limit(200);
      if (markTableResult("cross_vault_citations", error) || error || !Array.isArray(data)) {
        return [];
      }
      return data as CrossVaultCitationRow[];
    };

    const collected = new Map<string, CrossVaultCitationRow>();
    if (opts.sourceWorkId) {
      for (const r of await runQuery("source_work_id", [opts.sourceWorkId])) {
        collected.set(r.id, r);
      }
    }
    if (opts.targetWorkId) {
      for (const r of await runQuery("target_work_id", [opts.targetWorkId])) {
        collected.set(r.id, r);
      }
    }
    if (opts.workIds && opts.workIds.length > 0) {
      const [srcRows, tgtRows] = await Promise.all([
        runQuery("source_work_id", opts.workIds),
        runQuery("target_work_id", opts.workIds),
      ]);
      for (const r of [...srcRows, ...tgtRows]) {
        collected.set(r.id, r);
      }
    }

    return Array.from(collected.values());
  }

  /** Lists cross-vault claims (`supports|refutes|extends|cites`) relevant to a Topic Hub. */
  static async listTopicHubCitations(topicWorkIds: string[]): Promise<CrossVaultCitationRow[]> {
    return this.listWorkCitations({ workIds: topicWorkIds });
  }

  static async createCrossVaultCitation(input: {
    sourceWorkId: string;
    targetWorkId: string;
    relationType: CitationRelationType;
    contextExcerpt: string;
    createdBy: string;
  }): Promise<{ citation: CrossVaultCitationRow | null; error?: string }> {
    if (input.sourceWorkId === input.targetWorkId) {
      return { citation: null, error: "A published work cannot cite itself." };
    }
    if (isUnavailable("cross_vault_citations")) {
      return { citation: null, error: "cross_vault_citations schema unavailable" };
    }

    const { data, error } = await supabase
      .from("cross_vault_citations")
      .insert({
        source_work_id: input.sourceWorkId,
        target_work_id: input.targetWorkId,
        relation_type: input.relationType,
        context_excerpt: input.contextExcerpt.trim(),
        created_by: input.createdBy,
      })
      .select("*")
      .single();

    if (markTableResult("cross_vault_citations", error)) {
      return { citation: null, error: error?.message };
    }
    if (error || !data) {
      return { citation: null, error: error?.message ?? "Failed to create citation" };
    }
    return { citation: data as CrossVaultCitationRow };
  }

  /** Reads private-by-default Study Mode `course_enrollments` for the authenticated owner. */
  static async listUserEnrollments(userId: string): Promise<CourseEnrollmentRow[]> {
    if (!userId || isUnavailable("course_enrollments")) return [];
    const { data, error } = await supabase
      .from("course_enrollments")
      .select("*")
      .eq("user_id", userId)
      .order("last_active_at", { ascending: false });

    if (markTableResult("course_enrollments", error) || error || !Array.isArray(data)) {
      return [];
    }
    return data as CourseEnrollmentRow[];
  }

  static async upsertCourseEnrollment(input: {
    userId: string;
    courseWorkId: string;
    slotStatus?: EnrollmentSlotStatus;
  }): Promise<{ enrollment: CourseEnrollmentRow | null; error?: string }> {
    if (isUnavailable("course_enrollments")) {
      return { enrollment: null, error: "course_enrollments schema unavailable" };
    }
    const { data, error } = await supabase
      .from("course_enrollments")
      .upsert(
        {
          user_id: input.userId,
          course_work_id: input.courseWorkId,
          slot_status: input.slotStatus ?? "active",
          last_active_at: new Date().toISOString(),
        },
        { onConflict: "user_id,course_work_id" },
      )
      .select("*")
      .single();

    if (markTableResult("course_enrollments", error) || error || !data) {
      return { enrollment: null, error: error?.message };
    }
    return { enrollment: data as CourseEnrollmentRow };
  }

  /** Reads evidence-gated `learner_progress` rows for the authenticated owner or course author. */
  static async listLearnerProgress(
    userId: string,
    courseWorkId?: string,
  ): Promise<LearnerProgressRow[]> {
    if (!userId || isUnavailable("learner_progress")) return [];
    let query = supabase
      .from("learner_progress")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (courseWorkId) query = query.eq("course_work_id", courseWorkId);
    const { data, error } = await query;

    if (markTableResult("learner_progress", error) || error || !Array.isArray(data)) {
      return [];
    }
    return data as LearnerProgressRow[];
  }

  /**
   * Validates evidence-gated mastery rules via symmetric `PolicyEngine` BEFORE
   * touching Postgres (`applied` requires `artifactWorkId`; `instructor_verified` is Author-only).
   */
  static async upsertLearnerProgress(input: UpsertLearnerProgressInput): Promise<{
    progress: LearnerProgressRow | null;
    blockedByPolicy?: boolean;
    error?: string;
  }> {
    const gate = validateEvidenceGatedMasteryTransition({
      actorUserId: input.actorUserId,
      isSuperadmin: input.isSuperadmin,
      accountStatus: input.accountStatus,
      learnerUserId: input.learnerUserId,
      courseAuthorId: input.courseAuthorId,
      masteryTier: input.masteryTier,
      artifactWorkId: input.artifactWorkId,
      verificationSource: input.verificationSource,
    });

    if (!gate.allowed) {
      return {
        progress: null,
        blockedByPolicy: true,
        error: gate.reason ?? "evidence_gate_rejected",
      };
    }

    if (isUnavailable("learner_progress")) {
      return { progress: null, error: "learner_progress schema unavailable" };
    }

    const { data, error } = await supabase
      .from("learner_progress")
      .upsert(
        {
          user_id: input.learnerUserId,
          course_work_id: input.courseWorkId,
          unit_slug: input.unitSlug.trim(),
          mastery_tier: input.masteryTier as MasteryTier,
          artifact_work_id: input.artifactWorkId?.trim() || null,
          verification_source: input.verificationSource,
          verified_by: gate.verifiedBy,
          last_reinforced_at: new Date().toISOString(),
        },
        { onConflict: "user_id,course_work_id,unit_slug" },
      )
      .select("*")
      .single();

    if (markTableResult("learner_progress", error) || error || !data) {
      return { progress: null, error: error?.message };
    }
    return { progress: data as LearnerProgressRow };
  }

  /** Reads derived read-only `public.learner_mentor_status` view (`ADR-0032`). */
  static async getLearnerMentorStatus(
    userId: string,
  ): Promise<DerivedMentorStatus | null> {
    if (!userId || isUnavailable("learner_mentor_status")) return null;
    const { data, error } = await supabase
      .from("learner_mentor_status")
      .select("courses_taught_count, incoming_citations_count, downstream_forks_count, is_mentor")
      .eq("user_id", userId)
      .maybeSingle();

    if (markTableResult("learner_mentor_status", error) || error || !data) {
      return null;
    }

    const row = data as {
      courses_taught_count: number;
      incoming_citations_count: number;
      downstream_forks_count: number;
    };
    return deriveMentorStatus({
      coursesTaughtCount: row.courses_taught_count ?? 0,
      incomingCitationsCount: row.incoming_citations_count ?? 0,
      downstreamForksCount: row.downstream_forks_count ?? 0,
    });
  }

  /** Fetches real follower count & viewer following state from `public.user_follows`. */
  static async getFollowCounts(
    targetUserId: string,
    viewerUserId?: string | null,
  ): Promise<{ followersCount: number | null; isFollowing: boolean }> {
    if (!targetUserId || isUnavailable("user_follows")) {
      return { followersCount: null, isFollowing: false };
    }

    const { data, error } = await supabase
      .from("user_follows")
      .select("follower_id")
      .eq("following_id", targetUserId);

    if (markTableResult("user_follows", error) || error || !Array.isArray(data)) {
      return { followersCount: null, isFollowing: false };
    }

    const rows = data as Array<{ follower_id: string }>;
    return {
      followersCount: rows.length,
      isFollowing: Boolean(viewerUserId && rows.some((r) => r.follower_id === viewerUserId)),
    };
  }

  /** Toggles follow relationship in `public.user_follows`, rejecting self-follow symmetrically. */
  static async toggleFollowUser(
    followerId: string,
    targetUserId: string,
  ): Promise<{ following: boolean; error?: string }> {
    if (!followerId || !targetUserId) {
      return { following: false, error: "Missing user ID" };
    }
    if (followerId === targetUserId) {
      return { following: false, error: "Users cannot follow themselves." };
    }
    if (isUnavailable("user_follows")) {
      return { following: false, error: "user_follows schema unavailable" };
    }

    const { data: existing, error: checkErr } = await supabase
      .from("user_follows")
      .select("id")
      .eq("follower_id", followerId)
      .eq("following_id", targetUserId)
      .maybeSingle();

    if (markTableResult("user_follows", checkErr) || checkErr) {
      return { following: false, error: checkErr?.message };
    }

    if (existing && (existing as { id?: string }).id) {
      const { error: delErr } = await supabase
        .from("user_follows")
        .delete()
        .eq("follower_id", followerId)
        .eq("following_id", targetUserId);
      if (delErr) return { following: true, error: delErr.message };
      return { following: false };
    }

    const { error: insErr } = await supabase
      .from("user_follows")
      .insert({ follower_id: followerId, following_id: targetUserId });
    if (insErr) return { following: false, error: insErr.message };
    return { following: true };
  }

  /** Lists recent contextual sparks for one or more published works (`public.work_sparks`). */
  static async listWorkSparks(workIds: string[]): Promise<WorkSparkRow[]> {
    const cleanIds = Array.from(new Set(workIds.filter(Boolean)));
    if (cleanIds.length === 0 || isUnavailable("work_sparks")) return [];

    const { data, error } = await supabase
      .from("work_sparks")
      .select("*")
      .in("work_id", cleanIds)
      .order("created_at", { ascending: false })
      .limit(200);

    if (markTableResult("work_sparks", error) || error || !Array.isArray(data)) {
      return [];
    }
    return data as WorkSparkRow[];
  }

  /** Records a contextual spark (`spark_intent` enum, UNIQUE per user+work+intent). */
  static async upsertWorkSpark(input: {
    userId: string;
    workId: string;
    sparkIntent: SparkIntent;
    targetNoteSlug?: string | null;
    noteExcerpt?: string | null;
  }): Promise<{ spark: WorkSparkRow | null; error?: string }> {
    if (isUnavailable("work_sparks")) {
      return { spark: null, error: "work_sparks schema unavailable" };
    }
    const { data, error } = await supabase
      .from("work_sparks")
      .upsert(
        {
          user_id: input.userId,
          work_id: input.workId,
          spark_intent: input.sparkIntent,
          target_note_slug: input.targetNoteSlug ?? null,
          note_excerpt: input.noteExcerpt ?? null,
        },
        { onConflict: "user_id,work_id,spark_intent" },
      )
      .select("*")
      .single();

    if (markTableResult("work_sparks", error) || error || !data) {
      return { spark: null, error: error?.message };
    }
    return { spark: data as WorkSparkRow };
  }

  /** Removes a contextual spark (`(user_id, work_id, spark_intent)`). */
  static async removeWorkSpark(
    userId: string,
    workId: string,
    sparkIntent: SparkIntent,
  ): Promise<{ removed: boolean; error?: string }> {
    if (!userId || !workId) {
      return { removed: false, error: "Missing user or work ID" };
    }
    if (isUnavailable("work_sparks")) {
      return { removed: false, error: "work_sparks schema unavailable" };
    }
    const { error } = await supabase
      .from("work_sparks")
      .delete()
      .eq("user_id", userId)
      .eq("work_id", workId)
      .eq("spark_intent", sparkIntent);

    if (markTableResult("work_sparks", error) || error) {
      return { removed: false, error: error?.message };
    }
    return { removed: true };
  }

  /** Records scoped fork lineage metadata (`full|selective|remix`, `upstream_version_number`). */
  static async recordVaultFork(input: {
    sourceWorkId: string;
    forkedVaultId: string;
    forkedBy: string;
    forkMode?: ForkMode;
    upstreamVersionNumber?: number;
  }): Promise<{ fork: VaultForkRow | null; error?: string }> {
    if (isUnavailable("vault_forks")) {
      return { fork: null, error: "vault_forks schema unavailable" };
    }
    const { data, error } = await supabase
      .from("vault_forks")
      .upsert(
        {
          source_work_id: input.sourceWorkId,
          forked_vault_id: input.forkedVaultId,
          forked_by: input.forkedBy,
          fork_mode: input.forkMode ?? "full",
          upstream_version_number: Math.max(1, input.upstreamVersionNumber ?? 1),
        },
        { onConflict: "forked_vault_id" },
      )
      .select("*")
      .single();

    if (markTableResult("vault_forks", error) || error || !data) {
      return { fork: null, error: error?.message };
    }
    return { fork: data as VaultForkRow };
  }

  static async getVaultForkLineage(forkedVaultId: string): Promise<VaultForkRow | null> {
    if (!forkedVaultId || isUnavailable("vault_forks")) return null;
    const { data, error } = await supabase
      .from("vault_forks")
      .select("*")
      .eq("forked_vault_id", forkedVaultId)
      .maybeSingle();
    if (markTableResult("vault_forks", error) || error || !data) {
      return null;
    }
    return data as VaultForkRow;
  }

  static async updateVaultForkUpstreamVersion(
    forkedVaultId: string,
    upstreamVersionNumber: number,
  ): Promise<{ fork: VaultForkRow | null; error?: string }> {
    if (!forkedVaultId) return { fork: null, error: "Missing forkedVaultId" };
    if (isUnavailable("vault_forks")) {
      return { fork: null, error: "vault_forks schema unavailable" };
    }
    const { data, error } = await supabase
      .from("vault_forks")
      .update({ upstream_version_number: Math.max(1, upstreamVersionNumber) })
      .eq("forked_vault_id", forkedVaultId)
      .select("*")
      .single();
    if (markTableResult("vault_forks", error) || error || !data) {
      return { fork: null, error: error?.message };
    }
    return { fork: data as VaultForkRow };
  }

  static async detachVaultFork(
    forkedVaultId: string,
  ): Promise<{ fork: VaultForkRow | null; error?: string }> {
    if (!forkedVaultId) return { fork: null, error: "Missing forkedVaultId" };
    if (isUnavailable("vault_forks")) {
      return { fork: null, error: "vault_forks schema unavailable" };
    }
    const { data, error } = await supabase
      .from("vault_forks")
      .update({ detached_at: new Date().toISOString() })
      .eq("forked_vault_id", forkedVaultId)
      .select("*")
      .single();
    if (markTableResult("vault_forks", error) || error || !data) {
      return { fork: null, error: error?.message };
    }
    return { fork: data as VaultForkRow };
  }

  /**
   * Resolves the latest `?v=N` upstream snapshot for a forked work by first resolving
   * `sourceWorkId` -> `(vault_id, slug)` (or directly via `sourceVaultId`/`sourceSlug`).
   */
  static async fetchLatestPublishedWorkForUpstream(params: {
    sourceWorkId?: string | null;
    sourceVaultId?: string | null;
    sourceSlug?: string | null;
  }): Promise<PublishedWorkRow | null> {
    if (isUnavailable("published_works")) return null;
    let vaultId = params.sourceVaultId?.trim() || "";
    let slug = params.sourceSlug?.trim() || "";

    if ((!vaultId || !slug) && params.sourceWorkId) {
      const { data: origin, error: originErr } = await supabase
        .from("published_works")
        .select("vault_id, slug")
        .eq("id", params.sourceWorkId)
        .maybeSingle();
      if (!markTableResult("published_works", originErr) && origin) {
        const rec = origin as { vault_id?: string; slug?: string };
        vaultId = vaultId || rec.vault_id || "";
        slug = slug || rec.slug || "";
      }
    }

    if (!vaultId) return null;
    return this.getPublishedWorkVersion({
      vaultId,
      slug: slug || undefined,
    });
  }

  /** Aggregates real sparks and fork counts per `published_works.id` (returns null map if unmigrated). */
  static async getWorkCounts(workIds: string[]): Promise<WorkCountsResult> {
    if (workIds.length === 0) {
      return { sparksByWorkId: null, forksByWorkId: null };
    }

    let sparksByWorkId: Map<string, number> | null = null;
    if (!isUnavailable("work_sparks")) {
      const { data, error } = await supabase
        .from("work_sparks")
        .select("work_id")
        .in("work_id", workIds);
      if (!markTableResult("work_sparks", error) && !error && Array.isArray(data)) {
        sparksByWorkId = new Map<string, number>();
        for (const id of workIds) sparksByWorkId.set(id, 0);
        for (const row of data as Array<{ work_id: string }>) {
          sparksByWorkId.set(row.work_id, (sparksByWorkId.get(row.work_id) ?? 0) + 1);
        }
      }
    }

    let forksByWorkId: Map<string, number> | null = null;
    if (!isUnavailable("vault_forks")) {
      const { data, error } = await supabase
        .from("vault_forks")
        .select("source_work_id")
        .in("source_work_id", workIds);
      if (!markTableResult("vault_forks", error) && !error && Array.isArray(data)) {
        forksByWorkId = new Map<string, number>();
        for (const id of workIds) forksByWorkId.set(id, 0);
        for (const row of data as Array<{ source_work_id: string }>) {
          forksByWorkId.set(
            row.source_work_id,
            (forksByWorkId.get(row.source_work_id) ?? 0) + 1,
          );
        }
      }
    }

    return { sparksByWorkId, forksByWorkId };
  }
}
