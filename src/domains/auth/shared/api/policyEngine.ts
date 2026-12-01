import type {
  AccountLifecycleStatus,
  VaultMemberRole,
  VaultVisibility,
} from "@/types/collaboration";

export const DEFAULT_PUBLIC_LICENSE = "CC BY-SA 4.0";

export type PolicyAction =
  | "vault:read"
  | "vault:edit"
  | "vault:review"
  | "vault:publish"
  | "vault:comment"
  | "vault:manage_members"
  | "vault:manage_visibility"
  | "note:read_public";

export type PublicFormat = "atlas" | "publication" | "course" | "template";
export type CitationRelationType = "cites" | "supports" | "refutes" | "extends";
export type EnrollmentSlotStatus = "active" | "parked" | "completed";
export type MasteryTier = "explored" | "synthesized" | "applied";
export type MasteryVerificationSource = "self_directed_artifact" | "instructor_verified";
export type SparkIntent =
  | "clear_explanation"
  | "novel_connection"
  | "alternative_perspective"
  | "resource_tip";
export type ForkMode = "full" | "selective" | "remix";

export type SocialPolicyAction =
  | "work:publish"
  | "work:cite"
  | "work:fork"
  | "work:spark"
  | "progress:verify_instructor"
  | "enrollment:read_private";

export interface SocialPolicyResource {
  vaultId?: string | null;
  ownerId?: string | null;
  authorId?: string | null;
  courseAuthorId?: string | null;
  learnerUserId?: string | null;
  visibility?: VaultVisibility | null;
  allowCitation?: boolean | null;
  allowFork?: boolean | null;
  memberRole?: ResourceRole | null;
}

export interface EvidenceMasteryInput {
  actorUserId?: string | null;
  isSuperadmin?: boolean;
  accountStatus?: AccountLifecycleStatus | "active" | null;
  learnerUserId: string;
  courseAuthorId?: string | null;
  masteryTier: MasteryTier | string;
  artifactWorkId?: string | null;
  verificationSource: MasteryVerificationSource | string;
}

export type EvidenceMasteryRejectionReason =
  | "unauthenticated"
  | "account_blocked"
  | "mentor_is_derived_read_only"
  | "applied_requires_artifact"
  | "instructor_verified_author_only"
  | "learner_self_only";

export interface EvidenceMasteryValidationResult {
  allowed: boolean;
  reason?: EvidenceMasteryRejectionReason;
  verifiedBy: string | null;
}

export interface MentorStatusMetrics {
  coursesTaughtCount: number;
  incomingCitationsCount: number;
  downstreamForksCount: number;
}

export interface DerivedMentorStatus extends MentorStatusMetrics {
  isMentor: boolean;
}

export type ResourceRole = VaultMemberRole | "owner" | "superadmin" | "none";

export interface PolicyActor {
  userId?: string | null;
  accountStatus?: AccountLifecycleStatus | "active" | null;
  isSuperadmin?: boolean;
}

export interface PolicyResource {
  vaultId?: string | null;
  ownerId?: string | null;
  visibility?: VaultVisibility | null;
  noteFrontmatter?: Record<string, unknown> | null;
  memberRole?: ResourceRole | null;
}

export interface PolicyContext {
  viaValidShareLink?: boolean;
  shareLinkRole?: VaultMemberRole | null;
}

export interface EvaluatedVaultPermissions {
  role: ResourceRole;
  canEdit: boolean;
  canReview: boolean;
  canPublish: boolean;
  canComment: boolean;
  canManageMembers: boolean;
  canManageVisibility: boolean;
  isReadOnly: boolean;
}

const EDIT_ROLES: ReadonlySet<ResourceRole> = new Set([
  "contributor",
  "editor",
  "admin",
  "owner",
  "superadmin",
]);

const COMMENT_ROLES: ReadonlySet<ResourceRole> = new Set([
  "commenter",
  "contributor",
  "editor",
  "admin",
  "owner",
  "superadmin",
]);

const REVIEW_PUBLISH_ROLES: ReadonlySet<ResourceRole> = new Set([
  "editor",
  "admin",
  "owner",
  "superadmin",
]);

const MANAGE_ROLES: ReadonlySet<ResourceRole> = new Set([
  "admin",
  "owner",
  "superadmin",
]);

const ROLE_PRECEDENCE: Record<ResourceRole, number> = {
  none: 0,
  guest: 1,
  viewer: 2,
  commenter: 3,
  contributor: 4,
  editor: 5,
  admin: 6,
  owner: 7,
  superadmin: 8,
};

/** Returns `true` when note YAML frontmatter explicitly marks the note private. */
export function isNoteExcludedFromPublic(
  frontmatter?: Record<string, unknown> | null
): boolean {
  if (!frontmatter || typeof frontmatter !== "object") return false;
  if (frontmatter.private === true) return true;
  if (typeof frontmatter.visibility === "string") {
    return frontmatter.visibility.trim().toLowerCase() === "private";
  }
  return false;
}

/** Ensures published notes carry a citation-friendly license (defaults to CC BY-SA 4.0). */
export function ensurePublicNoteLicense(
  frontmatter: Record<string, unknown> = {},
  vaultDefaultLicense: string = DEFAULT_PUBLIC_LICENSE
): Record<string, unknown> {
  const current = frontmatter.license;
  if (typeof current === "string" && current.trim().length > 0) {
    return frontmatter;
  }
  return {
    ...frontmatter,
    license: vaultDefaultLicense || DEFAULT_PUBLIC_LICENSE,
  };
}

function resolveEffectiveRole(
  actor: PolicyActor,
  resource: PolicyResource,
  context?: PolicyContext
): ResourceRole {
  if (actor.isSuperadmin) return "superadmin";
  if (actor.userId && resource.ownerId && actor.userId === resource.ownerId) {
    return "owner";
  }

  let effective: ResourceRole = resource.memberRole ?? "none";

  if (context?.viaValidShareLink && context.shareLinkRole) {
    if (ROLE_PRECEDENCE[context.shareLinkRole] > ROLE_PRECEDENCE[effective]) {
      effective = context.shareLinkRole;
    }
  }

  return effective;
}

/**
 * Symmetric client-side RBAC + 4-State Visibility evaluator aligned with SQL `public.can_access_resource()`.
 */
export class PolicyEngine {
  static can(
    actor: PolicyActor,
    action: PolicyAction,
    resource: PolicyResource,
    context?: PolicyContext
  ): boolean {
    if (actor.isSuperadmin) return true;

    const accountStatus = actor.accountStatus ?? (actor.userId ? "approved" : null);
    const isBlockedAccount =
      accountStatus === "pending_approval" || accountStatus === "suspended";

    // Layer 1: pending_approval or suspended actors cannot access workspace or mutate resources.
    if (actor.userId && isBlockedAccount && action !== "note:read_public") {
      return false;
    }

    const visibility = resource.visibility ?? "private";

    if (action === "note:read_public") {
      if (isNoteExcludedFromPublic(resource.noteFrontmatter)) {
        return false;
      }
      if (visibility === "public_unlisted" || visibility === "public_listed") {
        return true;
      }
      if (visibility === "shared" && context?.viaValidShareLink) {
        return true;
      }
    }

    const effectiveRole = resolveEffectiveRole(actor, resource, context);

    if (action === "vault:read") {
      if (effectiveRole !== "none") return true;
      return (
        visibility === "public_unlisted" ||
        visibility === "public_listed" ||
        (visibility === "shared" && Boolean(context?.viaValidShareLink))
      );
    }

    if (effectiveRole === "none") return false;

    switch (action) {
      case "vault:comment":
        return COMMENT_ROLES.has(effectiveRole);
      case "vault:edit":
        return EDIT_ROLES.has(effectiveRole);
      case "vault:review":
      case "vault:publish":
        return REVIEW_PUBLISH_ROLES.has(effectiveRole);
      case "vault:manage_members":
      case "vault:manage_visibility":
        return MANAGE_ROLES.has(effectiveRole);
      default:
        return false;
    }
  }

  /**
   * Evaluates Fase 4A social, citation, fork, spark, and evidence-gated LMS actions
   * symmetrically with Postgres RLS in `20261123080000_fase_4a_honest_social_and_evidence_gated_mastery.sql`.
   */
  static canSocialAction(
    actor: PolicyActor,
    action: SocialPolicyAction,
    resource: SocialPolicyResource = {},
  ): boolean {
    if (actor.isSuperadmin) return true;
    if (!actor.userId) return false;

    const accountStatus = actor.accountStatus ?? "approved";
    if (accountStatus === "pending_approval" || accountStatus === "suspended") {
      return false;
    }

    const visibility = resource.visibility ?? "private";
    const isPublicReadable =
      visibility === "public_listed" || visibility === "public_unlisted";

    switch (action) {
      case "work:publish":
        return PolicyEngine.can(actor, "vault:publish", {
          vaultId: resource.vaultId,
          ownerId: resource.ownerId ?? resource.authorId,
          visibility,
          memberRole: resource.memberRole,
        });
      case "work:cite":
        if (resource.allowCitation === false) return false;
        return (
          isPublicReadable ||
          PolicyEngine.can(actor, "vault:read", {
            vaultId: resource.vaultId,
            ownerId: resource.ownerId ?? resource.authorId,
            visibility,
            memberRole: resource.memberRole,
          })
        );
      case "work:fork":
        if (resource.allowFork === false) return false;
        return (
          isPublicReadable ||
          PolicyEngine.can(actor, "vault:read", {
            vaultId: resource.vaultId,
            ownerId: resource.ownerId ?? resource.authorId,
            visibility,
            memberRole: resource.memberRole,
          })
        );
      case "work:spark":
        return (
          isPublicReadable ||
          PolicyEngine.can(actor, "vault:read", {
            vaultId: resource.vaultId,
            ownerId: resource.ownerId ?? resource.authorId,
            visibility,
            memberRole: resource.memberRole,
          })
        );
      case "progress:verify_instructor":
        return Boolean(
          resource.courseAuthorId && resource.courseAuthorId === actor.userId,
        );
      case "enrollment:read_private":
        return Boolean(
          resource.learnerUserId && resource.learnerUserId === actor.userId,
        );
      default:
        return false;
    }
  }
}

/**
 * Client-side symmetric validator mirroring SQL CHECK & RLS on `public.learner_progress` (`ADR-0032`):
 * - `mentor` is derived read-only (`learner_mentor_status`), never persisted in `learner_progress`.
 * - `masteryTier === 'applied'` strictly requires a non-empty `artifactWorkId`.
 * - `verificationSource === 'instructor_verified'` is reserved strictly for course author or superadmin.
 */
export function validateEvidenceGatedMasteryTransition(
  input: EvidenceMasteryInput,
): EvidenceMasteryValidationResult {
  if (!input.actorUserId) {
    return { allowed: false, reason: "unauthenticated", verifiedBy: null };
  }

  const status = input.accountStatus ?? "approved";
  if (!input.isSuperadmin && (status === "pending_approval" || status === "suspended")) {
    return { allowed: false, reason: "account_blocked", verifiedBy: null };
  }

  if (input.masteryTier === "mentor") {
    return { allowed: false, reason: "mentor_is_derived_read_only", verifiedBy: null };
  }

  if (
    input.masteryTier === "applied" &&
    !(typeof input.artifactWorkId === "string" && input.artifactWorkId.trim().length > 0)
  ) {
    return { allowed: false, reason: "applied_requires_artifact", verifiedBy: null };
  }

  if (input.verificationSource === "instructor_verified") {
    const canVerify =
      Boolean(input.isSuperadmin) ||
      Boolean(input.courseAuthorId && input.courseAuthorId === input.actorUserId);
    if (!canVerify) {
      return {
        allowed: false,
        reason: "instructor_verified_author_only",
        verifiedBy: null,
      };
    }
    return { allowed: true, verifiedBy: input.actorUserId };
  }

  const canWriteSelf =
    Boolean(input.isSuperadmin) || input.actorUserId === input.learnerUserId;
  if (!canWriteSelf) {
    return { allowed: false, reason: "learner_self_only", verifiedBy: null };
  }

  return { allowed: true, verifiedBy: null };
}

/**
 * Pure mirror of SQL read-only view `public.learner_mentor_status`:
 * derives mentor standing strictly from published courses taught, incoming citations (>= 3),
 * or downstream vault forks (>= 2).
 */
export function deriveMentorStatus(
  metrics: MentorStatusMetrics,
): DerivedMentorStatus {
  const coursesTaughtCount = Math.max(0, Math.floor(metrics.coursesTaughtCount));
  const incomingCitationsCount = Math.max(0, Math.floor(metrics.incomingCitationsCount));
  const downstreamForksCount = Math.max(0, Math.floor(metrics.downstreamForksCount));
  return {
    coursesTaughtCount,
    incomingCitationsCount,
    downstreamForksCount,
    isMentor:
      coursesTaughtCount > 0 ||
      incomingCitationsCount >= 3 ||
      downstreamForksCount >= 2,
  };
}

/** Computes UI capability booleans for a resolved vault role via `PolicyEngine`. */
export function evaluateVaultPermissions(params: {
  role: ResourceRole;
  accountStatus?: AccountLifecycleStatus | "active" | null;
  visibility?: VaultVisibility | null;
}): EvaluatedVaultPermissions {
  const actor: PolicyActor = {
    userId: params.role === "none" ? null : "active-user",
    accountStatus: params.accountStatus ?? "approved",
    isSuperadmin: params.role === "superadmin",
  };
  const resource: PolicyResource = {
    memberRole: params.role,
    visibility: params.visibility ?? "private",
  };

  const canEdit = PolicyEngine.can(actor, "vault:edit", resource);
  const canReview = PolicyEngine.can(actor, "vault:review", resource);
  const canPublish = PolicyEngine.can(actor, "vault:publish", resource);
  const canComment = PolicyEngine.can(actor, "vault:comment", resource);
  const canManageMembers = PolicyEngine.can(actor, "vault:manage_members", resource);
  const canManageVisibility = PolicyEngine.can(actor, "vault:manage_visibility", resource);
  const isReadOnly = !canEdit;

  return {
    role: params.role,
    canEdit,
    canReview,
    canPublish,
    canComment,
    canManageMembers,
    canManageVisibility,
    isReadOnly,
  };
}
