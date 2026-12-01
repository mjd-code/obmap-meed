import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import { THEME_PRESET_LIST } from "@/domains/settings/shared/utils/themePresets";
import type { WorkspaceSetupQuickStep } from "@/domains/settings/shared/hooks/useWorkspaceSetupController";
import type {
  AppearanceConfigBlock,
  DeepExplorerViewKind,
  GraphSolverKind,
  InterfaceProfileId,
  UserPreferences,
  VaultManifestV4,
  WorkspaceModeId,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

const QUICK_MODE_CHOICES: readonly { id: WorkspaceModeId; title: string; subtitle: string }[] = [
  { id: "freeform", title: "Freeform Writing", subtitle: "Open graph network, light metadata, calm note capture." },
  { id: "atlas", title: "Atlas Research", subtitle: "Structured concept maps, backlinks index & argument claims." },
  { id: "studio", title: "Studio Publishing", subtitle: "Longform essays, citation tables & timeline structure." },
  { id: "academy", title: "Study & Curriculum", subtitle: "Ordered prerequisite skill trees & distraction-free focus." },
];

const QUICK_STEPS_META = ["Purpose", "Theme & Density", "Reading", "Canvas & Views", "Review & Apply"] as const;

interface WorkspaceSetupQuickStepsProps {
  quickStep: WorkspaceSetupQuickStep;
  draftPrefs: UserPreferences;
  draftManifest: VaultManifestV4;
  personalDiffsCount: number;
  vaultDiffsCount: number;
  onGoToStep: (step: WorkspaceSetupQuickStep) => void;
  onSelectMode: (mode: WorkspaceModeId) => void;
  onPatchTheme: (themeId: string, mode?: "system" | "light" | "dark") => void;
  onSelectProfile: (profile: InterfaceProfileId) => void;
  onPatchEditor: (patch: Partial<AppearanceConfigBlock["editor"]>) => void;
  onPatchCanvasSolver: (solver: GraphSolverKind, freeForce: boolean) => void;
  onPatchExplorerView: (view: DeepExplorerViewKind) => void;
}

export function WorkspaceSetupQuickSteps({
  quickStep,
  draftPrefs,
  draftManifest,
  personalDiffsCount,
  vaultDiffsCount,
  onGoToStep,
  onSelectMode,
  onPatchTheme,
  onSelectProfile,
  onPatchEditor,
  onPatchCanvasSolver,
  onPatchExplorerView,
}: WorkspaceSetupQuickStepsProps) {
  return (
    <div className="rounded-xl border border-border bg-card/60 p-4 space-y-4" data-testid="workspace-setup-quick-flow">
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_STEPS_META.map((label, idx) => (
          <button
            key={label}
            type="button"
            data-testid={`setup-quick-step-${idx}`}
            onClick={() => onGoToStep(idx as WorkspaceSetupQuickStep)}
            className={cn(
              "rounded-full px-2.5 py-1 sidra-text-2xs font-medium border transition-colors",
              quickStep === idx
                ? "border-primary bg-primary/15 text-primary"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      {quickStep === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {QUICK_MODE_CHOICES.map((choice) => {
            const selected = draftManifest.mode.primary_mode === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                data-setup-mode-choice={choice.id}
                onClick={() => onSelectMode(choice.id)}
                className={cn(
                  "rounded-xl border p-3 text-left transition-colors",
                  selected ? "border-primary bg-primary/10 ring-1 ring-primary/30" : "border-border hover:bg-muted/40",
                )}
              >
                <p className="text-xs font-semibold text-foreground">{choice.title}</p>
                <p className="sidra-text-2xs text-muted-foreground mt-1">{choice.subtitle}</p>
              </button>
            );
          })}
        </div>
      )}

      {quickStep === 1 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {THEME_PRESET_LIST.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-setup-theme-choice={preset.id}
                onClick={() => onPatchTheme(preset.id, preset.mode)}
                className={cn(
                  "rounded-lg border p-2.5 text-left transition-colors",
                  draftPrefs.appearance.theme === preset.id ? "border-primary bg-primary/10" : "border-border",
                )}
              >
                <p className="text-xs font-medium text-foreground truncate">{preset.label}</p>
                <p className="sidra-text-2xs text-muted-foreground capitalize">{preset.mode}</p>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["minimal", "balanced", "pro"] as const).map((prof) => (
              <Button
                key={prof}
                type="button"
                size="sm"
                data-setup-profile-choice={prof}
                variant={draftPrefs.interfaceProfile === prof ? "default" : "outline"}
                onClick={() => onSelectProfile(prof as InterfaceProfileId)}
                className="h-7 px-3 text-xs capitalize"
              >
                {prof}
              </Button>
            ))}
          </div>
        </div>
      )}

      {quickStep === 2 && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {([
              { id: "reading", label: "Smart Read-First" },
              { id: "live", label: "Live Edit" },
              { id: "source", label: "Markdown Source" },
            ] as const).map((opt) => (
              <Button
                key={opt.id}
                type="button"
                size="sm"
                variant={draftPrefs.appearance.editor.default_view_mode === opt.id ? "default" : "outline"}
                onClick={() => onPatchEditor({ default_view_mode: opt.id })}
                className="h-7 px-3 text-xs"
              >
                {opt.label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["readable", "wide"] as const).map((w) => (
              <Button
                key={w}
                type="button"
                size="sm"
                data-setup-width-choice={w}
                variant={draftPrefs.appearance.editor.layout_width === w ? "default" : "outline"}
                onClick={() => onPatchEditor({ layout_width: w })}
                className="h-7 px-3 text-xs capitalize"
              >
                Width: {w}
              </Button>
            ))}
          </div>
        </div>
      )}

      {quickStep === 3 && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              data-setup-canvas-choice="free-force"
              variant={draftManifest.canvas_defaults.layout === "free-force" ? "default" : "outline"}
              onClick={() => onPatchCanvasSolver(draftManifest.canvas_defaults.solver, true)}
              className="h-7 px-3 text-xs"
            >
              Organic Free-Force
            </Button>
            {(["mindmap", "timeline", "fishbone", "argument-map", "skill-tree"] as GraphSolverKind[]).map((solver) => (
              <Button
                key={solver}
                type="button"
                size="sm"
                data-setup-canvas-choice={solver}
                variant={
                  draftManifest.canvas_defaults.layout === "deterministic" &&
                  draftManifest.canvas_defaults.solver === solver
                    ? "default"
                    : "outline"
                }
                onClick={() => onPatchCanvasSolver(solver, false)}
                className="h-7 px-3 text-xs capitalize"
              >
                {solver}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["table", "cards", "tree"] as DeepExplorerViewKind[]).map((v) => (
              <Button
                key={v}
                type="button"
                size="sm"
                variant={draftManifest.views_defaults.default_explorer_view === v ? "default" : "outline"}
                onClick={() => onPatchExplorerView(v)}
                className="h-7 px-3 text-xs capitalize"
              >
                Explorer: {v}
              </Button>
            ))}
          </div>
        </div>
      )}

      {quickStep === 4 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="setup-summary-review">
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
            <p className="text-xs font-semibold text-primary">Personal Preferences (Scope A)</p>
            <p className="sidra-text-2xs text-muted-foreground mt-1">
              {draftPrefs.appearance.theme} · {draftPrefs.interfaceProfile} · {personalDiffsCount} edits
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs font-semibold text-foreground">Vault Contract (Scope B)</p>
            <p className="sidra-text-2xs text-muted-foreground mt-1">
              Mode: {draftManifest.mode.primary_mode} · Solver: {draftManifest.canvas_defaults.solver} · {vaultDiffsCount} edits
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-border/60">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={quickStep === 0}
          onClick={() => onGoToStep((quickStep - 1) as WorkspaceSetupQuickStep)}
          className="h-7 px-2.5 text-xs gap-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={quickStep === 4}
          data-testid="setup-next-step-btn"
          onClick={() => onGoToStep((quickStep + 1) as WorkspaceSetupQuickStep)}
          className="h-7 px-2.5 text-xs gap-1"
        >
          Next <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
