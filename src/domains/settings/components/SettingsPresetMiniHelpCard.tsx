import { BookOpen, Compass, ShieldCheck } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import type { WorkspacePresetEntry } from "@/domains/settings/shared/utils/sidraConfigV4.schema";

const MODE_GUIDE: Record<string, string> = {
  freeform: "Eksplorasi bebas tanpa skema kaku; cocok untuk brain-dump, Zettelkasten cair, dan Free-Force 2D.",
  atlas: "Peta konsep & sintesis literatur deterministik berbasis Argument Map serta indeks backlinks.",
  studio: "Produksi esai, artikel, dan publikasi terstruktur dengan audit sitasi serta jadwal editorial.",
  academy: "Kurikulum pedagogis 5-level (Falsafah -> Instruksi) dengan prasyarat DAG dan Zen Focus.",
  scholar: "Pratinjau mode tinjauan sejawat & bibliografi akademik (Preview Only).",
};

export interface SettingsPresetMiniHelpCardProps {
  preset: WorkspacePresetEntry;
  isStaged: boolean;
}

/** Displays Mini Instruction-Helps for the staged or active Workspace Preset (workspace-modes AC-2). */
export function SettingsPresetMiniHelpCard({ preset, isStaged }: SettingsPresetMiniHelpCardProps) {
  const guide = MODE_GUIDE[preset.primaryMode] ?? preset.description;

  return (
    <section
      id="preset-mini-helps"
      data-testid="preset-mini-helps"
      className="rounded-xl border border-border bg-muted/20 p-4 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary shrink-0" />
          <h3 className="text-xs font-semibold text-foreground">
            Mini Instruction-Helps · {preset.name}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {preset.previewOnly && (
            <Badge variant="warning" className="sidra-text-2xs">
              Roadmap Preview
            </Badge>
          )}
          <Badge variant={isStaged ? "info" : "outline"} className="sidra-text-2xs">
            {isStaged ? "Pratinjau Staged" : "Preset Aktif"}
          </Badge>
        </div>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">{guide}</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sidra-text-2xs">
        <div className="rounded-md border border-border/60 bg-background/70 px-2.5 py-1.5">
          <span className="text-muted-foreground">Lensa Deep Explorer: </span>
          <span className="font-mono font-semibold text-foreground">{preset.configPatch.defaultView}</span>
        </div>
        <div className="rounded-md border border-border/60 bg-background/70 px-2.5 py-1.5">
          <span className="text-muted-foreground">Solver Bawaan: </span>
          <span className="font-mono font-semibold text-foreground">{preset.configPatch.defaultSolver}</span>
        </div>
        <div className="rounded-md border border-border/60 bg-background/70 px-2.5 py-1.5 flex items-center gap-1">
          <Compass className="h-3 w-3 text-primary shrink-0" />
          <span className="text-muted-foreground">Lens Publikasi: </span>
          <span className="font-mono font-semibold text-foreground">{preset.configPatch.defaultLens}</span>
        </div>
      </div>

      <p className="sidra-text-2xs text-success flex items-center gap-1.5">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        <span>
          Plaintext Sovereignty: Ganti Workspace Mode tidak pernah menghapus properti YAML atau mengubah berkas `.md`.
        </span>
      </p>
    </section>
  );
}
