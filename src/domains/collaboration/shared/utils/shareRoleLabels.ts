import type { CollaboratorRole, PresentationLens, PublishVisibility } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { VaultMemberRole } from "@/types/collaboration";

export type GeneralAccessLevel = "invited" | "workspace" | "anyone";

export interface RoleOption {
  id: VaultMemberRole;
  label: string;
  shortLabel: string;
  description: string;
}

/**
 * Notion-friendly role labels mapped 1:1 onto the 6 existing Postgres `vault_members.role` values.
 * Zero DB enum changes required.
 */
export const NOTION_ROLE_OPTIONS: readonly RoleOption[] = [
  {
    id: "admin",
    label: "Full access",
    shortLabel: "Full access",
    description: "Can edit, share, manage members, and publish.",
  },
  {
    id: "editor",
    label: "Can edit",
    shortLabel: "Can edit",
    description: "Can edit notes and publish changes directly.",
  },
  {
    id: "contributor",
    label: "Can contribute",
    shortLabel: "Can contribute",
    description: "Can draft notes and propose changes for review.",
  },
  {
    id: "commenter",
    label: "Can comment",
    shortLabel: "Can comment",
    description: "Can view and leave review comments.",
  },
  {
    id: "viewer",
    label: "Can view",
    shortLabel: "Can view",
    description: "Read-only access to shared notes.",
  },
  {
    id: "guest",
    label: "Can view (Guest)",
    shortLabel: "Guest",
    description: "Scoped read-only access for external guests.",
  },
] as const;

export function getNotionRoleLabel(role: CollaboratorRole | VaultMemberRole | string): string {
  const matched = NOTION_ROLE_OPTIONS.find((r) => r.id === role);
  if (matched) return matched.label;
  switch (role) {
    case "teacher":
      return "Can edit (Mentor)";
    case "student":
      return "Can contribute (Learner)";
    case "institution_admin":
      return "Full access (Institution)";
    default:
      return "Can view";
  }
}

export function visibilityToGeneralAccess(visibility: PublishVisibility): GeneralAccessLevel {
  if (visibility === "private") return "invited";
  if (visibility === "shared") return "workspace";
  return "anyone";
}

export function generalAccessToVisibility(
  level: GeneralAccessLevel,
  currentVisibility: PublishVisibility,
): PublishVisibility {
  if (level === "invited") return "private";
  if (level === "workspace") return "shared";
  return currentVisibility === "public_listed" ? "public_listed" : "public_unlisted";
}

export const PUBLIC_FORMAT_OPTIONS: readonly {
  id: PresentationLens;
  label: string;
  description: string;
}[] = [
  { id: "atlas", label: "Atlas", description: "Interactive visual knowledge graph & notes" },
  { id: "publication", label: "Publication", description: "Clean article & reader publication" },
  { id: "course", label: "Course", description: "Structured guided study & modules" },
  { id: "template", label: "Template", description: "Reusable starter vault template" },
] as const;

export const LINK_EXPIRY_OPTIONS = [
  { label: "24h", fullLabel: "24 hours", hours: 24 },
  { label: "7d", fullLabel: "7 days", hours: 168 },
  { label: "30d", fullLabel: "30 days", hours: 720 },
] as const;
