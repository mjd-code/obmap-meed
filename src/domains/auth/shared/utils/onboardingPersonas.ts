/**
 * Pure 5-Persona Intent Onboarding definitions (`onboarding.md` AC-3, `ADR-0028`, `ADR-0030`).
 * Zero developer jargon; maps plain user goals directly to Scope A `Interface Profile`
 * and Scope B `Workspace Mode` + Core Starter Preset.
 */

import type { SandboxModeId } from "./localGuestSession";

export type OnboardingPersonaId =
  | "writer"
  | "researcher"
  | "teacher"
  | "self_learner"
  | "pkm_power_user";

export interface OnboardingPersonaDefinition {
  id: OnboardingPersonaId;
  interfaceProfile: "minimal" | "balanced" | "pro";
  workspaceMode: SandboxModeId;
  alternateModes?: readonly SandboxModeId[];
  presetId: string;
  defaultVaultName: string;
  titleKey: string;
  descKey: string;
  setupKey: string;
}

export const ONBOARDING_PERSONAS: readonly OnboardingPersonaDefinition[] = [
  {
    id: "writer",
    interfaceProfile: "minimal",
    workspaceMode: "studio",
    presetId: "core-studio",
    defaultVaultName: "Writing Studio",
    titleKey: "onboarding.persona.writer.title",
    descKey: "onboarding.persona.writer.desc",
    setupKey: "onboarding.persona.writer.setup",
  },
  {
    id: "researcher",
    interfaceProfile: "balanced",
    workspaceMode: "atlas",
    presetId: "core-atlas",
    defaultVaultName: "Research Atlas",
    titleKey: "onboarding.persona.researcher.title",
    descKey: "onboarding.persona.researcher.desc",
    setupKey: "onboarding.persona.researcher.setup",
  },
  {
    id: "teacher",
    interfaceProfile: "balanced",
    workspaceMode: "study",
    presetId: "core-academy",
    defaultVaultName: "Course Curriculum",
    titleKey: "onboarding.persona.teacher.title",
    descKey: "onboarding.persona.teacher.desc",
    setupKey: "onboarding.persona.teacher.setup",
  },
  {
    id: "self_learner",
    interfaceProfile: "minimal",
    workspaceMode: "study",
    alternateModes: ["study", "freeform"],
    presetId: "core-academy",
    defaultVaultName: "Personal Study Hub",
    titleKey: "onboarding.persona.selfLearner.title",
    descKey: "onboarding.persona.selfLearner.desc",
    setupKey: "onboarding.persona.selfLearner.setup",
  },
  {
    id: "pkm_power_user",
    interfaceProfile: "pro",
    workspaceMode: "freeform",
    presetId: "core-freeform",
    defaultVaultName: "Knowledge OS Vault",
    titleKey: "onboarding.persona.pkm.title",
    descKey: "onboarding.persona.pkm.desc",
    setupKey: "onboarding.persona.pkm.setup",
  },
] as const;

export function getOnboardingPersonaById(
  id: OnboardingPersonaId | string,
): OnboardingPersonaDefinition {
  return ONBOARDING_PERSONAS.find((p) => p.id === id) ?? ONBOARDING_PERSONAS[1];
}

export function resolvePresetIdForMode(mode: SandboxModeId): string {
  switch (mode) {
    case "studio":
      return "core-studio";
    case "atlas":
      return "core-atlas";
    case "study":
      return "core-academy";
    case "freeform":
    default:
      return "core-freeform";
  }
}
