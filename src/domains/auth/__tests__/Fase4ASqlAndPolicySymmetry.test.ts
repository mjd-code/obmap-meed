import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PolicyEngine,
  deriveMentorStatus,
  validateEvidenceGatedMasteryTransition,
} from "@/domains/auth/shared/api/policyEngine";

const ROOT = process.cwd();
const MIGRATION_NAME = "20261123080000_fase_4a_honest_social_and_evidence_gated_mastery.sql";
const MIGRATION_PATH = path.join(ROOT, "supabase", "migrations", MIGRATION_NAME);

describe("Fase 4A (v0.4.4): Chronological Social SQL Migration & Symmetric PolicyEngine", () => {
  it("contains chronological migration with all 7 tables, view, CHECK constraints, GRANTS, and RLS policies", () => {
    expect(/^\d{14}_[a-z0-9_]+\.sql$/.test(MIGRATION_NAME)).toBe(true);
    expect(fs.existsSync(MIGRATION_PATH)).toBe(true);
    const sql = fs.readFileSync(MIGRATION_PATH, "utf8");

    // 1. Profile extensions + updated anon-safe RPC (no email)
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS affiliation TEXT");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS orcid_id TEXT");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS headline TEXT");
    expect(sql).toContain("CREATE FUNCTION public.get_public_profile_by_handle");

    // 2. Enums (no 'mentor' in mastery_tier, no 'lens' in spark_intent)
    expect(sql).toContain("CREATE TYPE public.mastery_tier AS ENUM ('explored', 'synthesized', 'applied')");
    const sparkEnumMatch = sql.match(/CREATE TYPE public\.spark_intent AS ENUM\s*\(([\s\S]*?)\);/);
    expect(sparkEnumMatch).not.toBeNull();
    expect(sparkEnumMatch?.[1]).not.toMatch(/lens/i);

    // 3. Core 7 tables & read-only view
    for (const obj of [
      "public.published_works",
      "public.cross_vault_citations",
      "public.course_enrollments",
      "public.learner_progress",
      "public.work_sparks",
      "public.vault_forks",
      "public.user_follows",
      "public.learner_mentor_status",
    ]) {
      expect(sql).toContain(obj);
    }

    // 4. Hard SQL Evidence Gate + Anti-Spam UNIQUE + Author-only verification + GRANT parity
    expect(sql).toMatch(/CHECK\s*\(\s*mastery_tier\s*<>\s*'applied'\s*OR\s*artifact_work_id\s+IS\s+NOT\s+NULL\s*\)/i);
    expect(sql).toContain("UNIQUE (user_id, work_id, spark_intent)");
    expect(sql).toContain("public.is_course_work_author(course_work_id, auth.uid())");
    expect(sql).toContain("REVOKE ALL ON public.course_enrollments FROM anon;");
    expect(sql).toContain("REVOKE ALL ON public.learner_progress FROM anon;");
    expect(sql).toContain("GRANT SELECT, INSERT, UPDATE, DELETE ON public.learner_progress TO authenticated;");
    expect(sql).toContain("GRANT ALL ON public.learner_progress TO service_role;");
    expect(sql).toContain("WITH (security_invoker = true)");
  });

  it("enforces evidence-gated mastery transitions symmetrically with SQL CHECK and Author-only RLS", () => {
    expect(
      validateEvidenceGatedMasteryTransition({
        actorUserId: "u-learner",
        learnerUserId: "u-learner",
        courseAuthorId: "u-author",
        masteryTier: "mentor",
        artifactWorkId: "w-1",
        verificationSource: "self_directed_artifact",
      }),
    ).toEqual({
      allowed: false,
      reason: "mentor_is_derived_read_only",
      verifiedBy: null,
    });

    expect(
      validateEvidenceGatedMasteryTransition({
        actorUserId: "u-learner",
        learnerUserId: "u-learner",
        courseAuthorId: "u-author",
        masteryTier: "applied",
        artifactWorkId: null,
        verificationSource: "self_directed_artifact",
      }),
    ).toEqual({
      allowed: false,
      reason: "applied_requires_artifact",
      verifiedBy: null,
    });

    expect(
      validateEvidenceGatedMasteryTransition({
        actorUserId: "u-learner",
        learnerUserId: "u-learner",
        courseAuthorId: "u-author",
        masteryTier: "applied",
        artifactWorkId: "work-uuid-123",
        verificationSource: "self_directed_artifact",
      }),
    ).toEqual({
      allowed: true,
      verifiedBy: null,
    });

    expect(
      validateEvidenceGatedMasteryTransition({
        actorUserId: "u-learner",
        learnerUserId: "u-learner",
        courseAuthorId: "u-author",
        masteryTier: "applied",
        artifactWorkId: "work-uuid-123",
        verificationSource: "instructor_verified",
      }),
    ).toEqual({
      allowed: false,
      reason: "instructor_verified_author_only",
      verifiedBy: null,
    });

    expect(
      validateEvidenceGatedMasteryTransition({
        actorUserId: "u-author",
        learnerUserId: "u-learner",
        courseAuthorId: "u-author",
        masteryTier: "applied",
        artifactWorkId: "work-uuid-123",
        verificationSource: "instructor_verified",
      }),
    ).toEqual({
      allowed: true,
      verifiedBy: "u-author",
    });

    expect(
      validateEvidenceGatedMasteryTransition({
        actorUserId: "u-pending",
        accountStatus: "pending_approval",
        learnerUserId: "u-pending",
        masteryTier: "explored",
        verificationSource: "self_directed_artifact",
      }),
    ).toEqual({
      allowed: false,
      reason: "account_blocked",
      verifiedBy: null,
    });
  });

  it("derives mentor standing read-only and evaluates social PolicyEngine actions", () => {
    expect(
      deriveMentorStatus({ coursesTaughtCount: 0, incomingCitationsCount: 2, downstreamForksCount: 1 })
        .isMentor,
    ).toBe(false);
    expect(
      deriveMentorStatus({ coursesTaughtCount: 1, incomingCitationsCount: 0, downstreamForksCount: 0 })
        .isMentor,
    ).toBe(true);
    expect(
      deriveMentorStatus({ coursesTaughtCount: 0, incomingCitationsCount: 3, downstreamForksCount: 0 })
        .isMentor,
    ).toBe(true);
    expect(
      deriveMentorStatus({ coursesTaughtCount: 0, incomingCitationsCount: 0, downstreamForksCount: 2 })
        .isMentor,
    ).toBe(true);

    expect(
      PolicyEngine.canSocialAction(
        { userId: "u-viewer", accountStatus: "approved" },
        "work:cite",
        { visibility: "public_listed", allowCitation: false },
      ),
    ).toBe(false);
    expect(
      PolicyEngine.canSocialAction(
        { userId: "u-viewer", accountStatus: "approved" },
        "work:fork",
        { visibility: "public_listed", allowFork: true },
      ),
    ).toBe(true);
    expect(
      PolicyEngine.canSocialAction(
        { userId: "u-author", accountStatus: "approved" },
        "progress:verify_instructor",
        { courseAuthorId: "u-author" },
      ),
    ).toBe(true);
    expect(
      PolicyEngine.canSocialAction(
        { userId: "u-other", accountStatus: "approved" },
        "enrollment:read_private",
        { learnerUserId: "u-learner" },
      ),
    ).toBe(false);
  });

  it("contains chronological 5E hierarchical publishing SQL migration with tree columns, backfill, work_scope, and SECURITY INVOKER RPC", () => {
    const HIERARCHICAL_MIGRATION = "20261124090000_hierarchical_publishing.sql";
    const hierarchicalPath = path.join(ROOT, "supabase", "migrations", HIERARCHICAL_MIGRATION);
    expect(/^\d{14}_[a-z0-9_]+\.sql$/.test(HIERARCHICAL_MIGRATION)).toBe(true);
    expect(fs.existsSync(hierarchicalPath)).toBe(true);
    const sql = fs.readFileSync(hierarchicalPath, "utf8");

    for (const fragment of [
      "ADD COLUMN IF NOT EXISTS local_node_id TEXT",
      "ADD COLUMN IF NOT EXISTS node_type TEXT NOT NULL DEFAULT 'file'",
      "CHECK (node_type IN ('folder', 'file', 'media', 'pdf'))",
      "ADD COLUMN IF NOT EXISTS parent_note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL",
      "ADD COLUMN IF NOT EXISTS parent_local_id TEXT",
      "ADD COLUMN IF NOT EXISTS depth INTEGER NOT NULL DEFAULT 0",
      "idx_notes_vault_local_node_id",
      "WHERE local_node_id IS NOT NULL",
      "idx_notes_vault_parent_note_id",
      "ADD COLUMN IF NOT EXISTS work_scope TEXT NOT NULL DEFAULT 'vault'",
      "CHECK (work_scope IN ('vault', 'folder', 'note'))",
      "CREATE OR REPLACE FUNCTION public.set_note_subtree_status",
      "SECURITY INVOKER",
      "SET search_path = public, pg_catalog",
      "REVOKE ALL ON FUNCTION public.set_note_subtree_status(UUID, public.note_status) FROM PUBLIC, anon;",
      "GRANT EXECUTE ON FUNCTION public.set_note_subtree_status(UUID, public.note_status) TO authenticated, service_role;",
      "DOWN MIGRATION",
    ]) {
      expect(sql).toContain(fragment);
    }
  });
});
