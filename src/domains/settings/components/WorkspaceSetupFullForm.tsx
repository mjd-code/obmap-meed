import { Badge } from "@/global/ui/badge";
import { Label } from "@/global/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/global/ui/select";
import { Slider } from "@/global/ui/slider-number";
import { THEME_PRESET_LIST } from "@/domains/settings/shared/utils/themePresets";
import type {
  AppearanceConfigBlock,
  AppLocale,
  BackupScheduleFrequency,
  DeepExplorerViewKind,
  GraphSolverKind,
  InterfaceProfileId,
  PublishVisibility,
  UserPreferences,
  VaultManifestV4,
  WorkspaceModeId,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { SetupRuntimeOverlayDraft } from "@/domains/settings/shared/hooks/useWorkspaceSetupController";

interface WorkspaceSetupFullFormProps {
  draftPrefs: UserPreferences;
  draftManifest: VaultManifestV4;
  draftRuntime: SetupRuntimeOverlayDraft;
  onSelectMode: (mode: WorkspaceModeId) => void;
  onSelectProfile: (profile: InterfaceProfileId) => void;
  onPatchTheme: (themeId: string, colorMode?: "system" | "light" | "dark") => void;
  onPatchLocale: (locale: AppLocale) => void;
  onPatchEditor: (patch: Partial<AppearanceConfigBlock["editor"]>) => void;
  onPatchCanvasSolver: (solver: GraphSolverKind, freeForce: boolean) => void;
  onPatchExplorerView: (view: DeepExplorerViewKind) => void;
  onPatchExplorerDepth: (depth: number) => void;
  onPatchRuntime: (patch: Partial<SetupRuntimeOverlayDraft>) => void;
}

export function WorkspaceSetupFullForm({
  draftPrefs,
  draftManifest,
  draftRuntime,
  onSelectMode,
  onSelectProfile,
  onPatchTheme,
  onPatchLocale,
  onPatchEditor,
  onPatchCanvasSolver,
  onPatchExplorerView,
  onPatchExplorerDepth,
  onPatchRuntime,
}: WorkspaceSetupFullFormProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="workspace-setup-full-form">
      <div className="rounded-xl border border-primary/25 bg-card/60 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">Personal Comfort</h3>
          <Badge variant="outline" className="sidra-text-2xs border-primary/40 text-primary">Scope A</Badge>
        </div>

        <div className="space-y-1">
          <Label className="sidra-text-2xs">Theme Preset &amp; Color Scheme</Label>
          <Select value={draftPrefs.appearance.theme} onValueChange={(v) => onPatchTheme(v)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {THEME_PRESET_LIST.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Interface Profile</Label>
            <Select value={draftPrefs.interfaceProfile} onValueChange={(v) => onSelectProfile(v as InterfaceProfileId)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="minimal">Minimal</SelectItem>
                <SelectItem value="balanced">Balanced</SelectItem>
                <SelectItem value="pro">Pro</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Language</Label>
            <Select value={draftPrefs.locale} onValueChange={(v) => onPatchLocale(v as AppLocale)}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English (EN)</SelectItem>
                <SelectItem value="id">Indonesia (ID)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Document View</Label>
            <Select
              value={draftPrefs.appearance.editor.default_view_mode}
              onValueChange={(v) => onPatchEditor({ default_view_mode: v as "reading" | "live" | "source" })}
            >
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="reading">Read First</SelectItem>
                <SelectItem value="live">Live Edit</SelectItem>
                <SelectItem value="source">Markdown Source</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Page Width</Label>
            <Select
              value={draftPrefs.appearance.editor.layout_width}
              onValueChange={(v) => onPatchEditor({ layout_width: v as "readable" | "wide" })}
            >
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="readable">Readable</SelectItem>
                <SelectItem value="wide">Wide</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="sidra-text-2xs">Font Size ({draftPrefs.appearance.editor.font_size_px}px)</Label>
          <Slider
            min={12}
            max={24}
            step={1}
            value={[draftPrefs.appearance.editor.font_size_px]}
            onValueChange={([v]) => onPatchEditor({ font_size_px: v })}
          />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card/60 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">Vault Contract</h3>
          <Badge variant="outline" className="sidra-text-2xs">Scope B</Badge>
        </div>

        <div className="space-y-1">
          <Label className="sidra-text-2xs">Workspace Mode</Label>
          <Select value={draftManifest.mode.primary_mode} onValueChange={(v) => onSelectMode(v as WorkspaceModeId)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="freeform">Freeform</SelectItem>
              <SelectItem value="atlas">Atlas</SelectItem>
              <SelectItem value="studio">Studio</SelectItem>
              <SelectItem value="academy">Study</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Canvas Engine</Label>
            <Select
              value={draftManifest.canvas_defaults.layout === "free-force" ? "free-force" : draftManifest.canvas_defaults.solver}
              onValueChange={(v) =>
                v === "free-force"
                  ? onPatchCanvasSolver(draftManifest.canvas_defaults.solver, true)
                  : onPatchCanvasSolver(v as GraphSolverKind, false)
              }
            >
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="free-force">Free-Force D3</SelectItem>
                <SelectItem value="mindmap">Mindmap</SelectItem>
                <SelectItem value="argument-map">Argument Map</SelectItem>
                <SelectItem value="timeline">Timeline</SelectItem>
                <SelectItem value="fishbone">Fishbone</SelectItem>
                <SelectItem value="skill-tree">Skill Tree</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Explorer View</Label>
            <Select
              value={draftManifest.views_defaults.default_explorer_view}
              onValueChange={(v) => onPatchExplorerView(v as DeepExplorerViewKind)}
            >
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cards">Cards</SelectItem>
                <SelectItem value="table">Table</SelectItem>
                <SelectItem value="tree">Tree</SelectItem>
                <SelectItem value="diagram">Diagram</SelectItem>
                <SelectItem value="graph">Graph</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Sharing Default</Label>
            <Select value={draftRuntime.visibility} onValueChange={(v) => onPatchRuntime({ visibility: v as PublishVisibility })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="private">Private</SelectItem>
                <SelectItem value="shared">Shared Only</SelectItem>
                <SelectItem value="public_unlisted">Unlisted Link</SelectItem>
                <SelectItem value="public_listed">Public Listed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="sidra-text-2xs">Auto-Checkpoint</Label>
            <Select
              value={draftRuntime.autoBackupSchedule}
              onValueChange={(v) => onPatchRuntime({ autoBackupSchedule: v as BackupScheduleFrequency })}
            >
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">Manual</SelectItem>
                <SelectItem value="hourly">Hourly</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="sidra-text-2xs">Default Explorer Depth ({draftManifest.views_defaults.default_depth})</Label>
          <Slider
            min={1}
            max={10}
            step={1}
            value={[draftManifest.views_defaults.default_depth]}
            onValueChange={([v]) => onPatchExplorerDepth(v)}
          />
        </div>
      </div>
    </div>
  );
}
