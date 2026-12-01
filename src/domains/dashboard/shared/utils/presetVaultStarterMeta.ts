/**
 * Lightweight Core Vault Starter Metadata (`Wave 2B · v0.2.2`, `ADR-0028`).
 *
 * Keeps the 4 Mode Starter metadata (`Freeform`, `Atlas`, `Studio`, `Study`)
 * in a small, pure metadata module without bundling starter `.md` bodies.
 */

import { BUILT_IN_PRESETS } from "@/domains/settings/shared/utils/presetCatalog";
import type { WorkspacePresetEntry } from "@/domains/settings/shared/utils/sidraConfigV4.schema";

export interface CoreDashboardPresetMeta {
  preset: WorkspacePresetEntry;
  tagline: string;
  starterVaultName: string;
  lensLabel: string;
}

const PRESET_EXTRAS: Record<
  string,
  { tagline: string; starterVaultName: string; lensLabel: string }
> = {
  "core-atlas": {
    tagline: "Peta konsep & argument map deterministik",
    starterVaultName: "Atlas Riset",
    lensLabel: "Diagram · Argument Map",
  },
  "core-studio": {
    tagline: "Penulisan esai panjang & audit sitasi",
    starterVaultName: "Studio Editorial",
    lensLabel: "Table · Timeline",
  },
  "core-academy": {
    tagline: "Pohon kompetensi 5-level & mode fokus",
    starterVaultName: "Academy Kursus",
    lensLabel: "Skill Tree · LMS",
  },
  "core-freeform": {
    tagline: "Eksplorasi asosiatif bebas D3 Free-Force",
    starterVaultName: "Catatan Bebas",
    lensLabel: "Graph · Free-Force",
  },
};

export const CORE_DASHBOARD_PRESETS: readonly CoreDashboardPresetMeta[] =
  BUILT_IN_PRESETS.filter((p) => !p.previewOnly).map((preset) => {
    const extras = PRESET_EXTRAS[preset.id] ?? {
      tagline: preset.description,
      starterVaultName: `Vault ${preset.name}`,
      lensLabel: preset.configPatch.defaultView,
    };
    return { preset, ...extras };
  });
