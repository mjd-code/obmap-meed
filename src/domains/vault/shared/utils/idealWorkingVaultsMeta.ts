import type {
  GraphSolverKind,
  WorkspaceModeId,
} from "@/global/types/domainContracts";

export interface IdealWorkingVaultMeta {
  key: string;
  name: string;
  primaryMode: WorkspaceModeId;
  defaultSolver: GraphSolverKind;
}

export const IDEAL_WORKING_VAULT_META: readonly IdealWorkingVaultMeta[] = [
  {
    key: "sidra-guide-freeform",
    name: "Sidra Guide — Freeform Workbench",
    primaryMode: "freeform",
    defaultSolver: "mindmap",
  },
  {
    key: "sidra-atlas-research",
    name: "Atlas Pengetahuan — Riset & Argument Mapping",
    primaryMode: "atlas",
    defaultSolver: "argument-map",
  },
  {
    key: "sidra-studio-editorial",
    name: "Studio Editorial — Monograf & Publikasi",
    primaryMode: "studio",
    defaultSolver: "timeline",
  },
  {
    key: "sidra-academy-curriculum",
    name: "Sidra Academy — Kurikulum Living Skill Tree",
    primaryMode: "academy",
    defaultSolver: "skill-tree",
  },
  {
    key: "sidra-template-fishbone",
    name: "Template Playbook — Fishbone Root-Cause Audit",
    primaryMode: "atlas",
    defaultSolver: "fishbone",
  },
] as const;

export const IDEAL_WORKING_VAULT_NAMES: readonly string[] = IDEAL_WORKING_VAULT_META.map(
  (item) => item.name,
);
