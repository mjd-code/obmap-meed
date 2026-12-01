import { useEffect, useRef } from "react";
import { Code2, FileText, Layout, Network } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import { useTranslation } from "@/global/i18n";
import { resolveThemePreset } from "@/domains/settings/shared/utils/themePresets";
import type { JsonDiffEntry } from "@/domains/settings/shared/utils/configPortabilityService";
import type {
  AppearanceConfigBlock,
  UserPreferences,
  VaultManifestV4,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { SetupPreviewSurface } from "@/domains/settings/shared/hooks/useWorkspaceSetupController";

interface WorkspaceSetupLivePreviewProps {
  previewSurface: SetupPreviewSurface;
  onSelectSurface: (surface: SetupPreviewSurface) => void;
  draftPrefs: UserPreferences;
  draftManifest: VaultManifestV4;
  personalDiffs: readonly JsonDiffEntry[];
  vaultDiffs: readonly JsonDiffEntry[];
  onPatchChromeDesktop: (patch: Partial<AppearanceConfigBlock["chrome"]["desktop"]>) => void;
}

export function WorkspaceSetupLivePreview({
  previewSurface,
  onSelectSurface,
  draftPrefs,
  draftManifest,
  personalDiffs,
  vaultDiffs,
  onPatchChromeDesktop,
}: WorkspaceSetupLivePreviewProps) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const preset = resolveThemePreset(draftPrefs.appearance.theme, draftPrefs.appearance.custom_themes);
  const editorCfg = draftPrefs.appearance.editor;
  const chrome = draftPrefs.appearance.chrome.desktop;
  const isFreeForce = draftManifest.canvas_defaults.layout === "free-force";
  const activeSolver = isFreeForce ? "free-force" : draftManifest.canvas_defaults.solver;

  useEffect(() => {
    if (previewSurface !== "canvas") return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.("2d");
    if (!canvas || !ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `hsl(${preset.colors.canvasBackground})`;
    ctx.fillRect(0, 0, w, h);

    const points: Array<[number, number, string]> =
      activeSolver === "timeline"
        ? [
            [48, h * 0.5, "Start"],
            [115, h * 0.5, "Notes"],
            [185, h * 0.5, "Draft"],
            [255, h * 0.5, "Publish"],
          ]
        : activeSolver === "free-force"
          ? [
              [w * 0.5, h * 0.48, "Hub"],
              [w * 0.24, h * 0.26, "Tag"],
              [w * 0.78, h * 0.28, "Ref"],
              [w * 0.3, h * 0.76, "Idea"],
              [w * 0.72, h * 0.72, "Cite"],
            ]
          : [
              [65, h * 0.5, "Root"],
              [170, h * 0.24, "Topic A"],
              [170, h * 0.5, "Topic B"],
              [170, h * 0.76, "Topic C"],
              [265, h * 0.34, "Leaf"],
            ];

    ctx.strokeStyle = `hsl(${preset.colors.linkColor} / 0.65)`;
    ctx.lineWidth = 1.75;
    for (let i = 1; i < points.length; i += 1) {
      const [sx, sy] = activeSolver === "timeline" ? points[i - 1] : points[0];
      const [tx, ty] = points[i];
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    points.forEach(([x, y, label], idx) => {
      ctx.fillStyle = idx === 0 ? `hsl(${preset.colors.folderNodeColor})` : `hsl(${preset.colors.fileNodeColor})`;
      ctx.beginPath();
      ctx.arc(x, y, idx === 0 ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsl(${preset.colors.foreground})`;
      ctx.font = "10px sans-serif";
      ctx.fillText(label, x - 12, y - 10);
    });
  }, [activeSolver, preset.colors, previewSurface]);

  const surfaces: Array<{ id: SetupPreviewSurface; label: string; icon: typeof FileText }> = [
    { id: "document", label: t("settings.setup.previewDocument"), icon: FileText },
    { id: "canvas", label: t("settings.setup.previewCanvas"), icon: Network },
    { id: "shell", label: t("settings.setup.previewShell"), icon: Layout },
    { id: "diff", label: `${t("settings.setup.previewDiff")} (${personalDiffs.length + vaultDiffs.length})`, icon: Code2 },
  ];

  return (
    <section
      id="workspace-setup-preview"
      data-testid="workspace-setup-live-preview"
      data-preview-surface={previewSurface}
      data-preview-solver={activeSolver}
      className="rounded-xl border border-border bg-card/80 p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">Live 4-Surface Preview</span>
        <div className="inline-flex flex-wrap rounded-lg border border-border bg-muted/40 p-0.5 gap-0.5">
          {surfaces.map((s) => {
            const Icon = s.icon;
            return (
              <Button
                key={s.id}
                type="button"
                size="sm"
                data-testid={`setup-preview-tab-${s.id}`}
                variant={previewSurface === s.id ? "secondary" : "ghost"}
                onClick={() => onSelectSurface(s.id)}
                className="h-6 px-2 sidra-text-2xs gap-1"
              >
                <Icon className="h-3 w-3" />
                <span>{s.label}</span>
              </Button>
            );
          })}
        </div>
      </div>

      {previewSurface === "document" && (
        <div
          data-testid="setup-preview-document"
          className="rounded-lg border p-3.5 space-y-2.5 transition-colors"
          style={{
            backgroundColor: `hsl(${preset.colors.background})`,
            color: `hsl(${preset.colors.foreground})`,
            borderColor: `hsl(${preset.colors.border})`,
            fontFamily: editorCfg.font_family,
            fontSize: `${Math.min(18, Math.max(12, editorCfg.font_size_px))}px`,
            lineHeight: editorCfg.line_height,
          }}
        >
          <div className="flex items-center justify-between gap-2 border-b pb-1.5" style={{ borderColor: `hsl(${preset.colors.border})` }}>
            <span className="text-xs font-bold tracking-tight">Epistemic Synthesis Note</span>
            <Badge variant="outline" className="sidra-text-2xs">
              {editorCfg.default_view_mode} · {editorCfg.layout_width}
            </Badge>
          </div>
          <p className="opacity-90 text-[0.85em]">
            Clear notes link atomic claims to primary evidence. Adjust typography, spacing, and reading width cleanly.
          </p>
          <div
            className="rounded border px-2.5 py-1.5 text-[0.8em]"
            style={{
              backgroundColor: `hsl(${preset.colors.card})`,
              borderColor: `hsl(${preset.colors.primary} / 0.4)`,
            }}
          >
            Table Preview: Claims (3) · Citations (5) · Status: Evergreen
          </div>
        </div>
      )}

      {previewSurface === "canvas" && (
        <div data-testid="setup-preview-canvas" className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <Badge variant="outline" className="font-mono sidra-text-2xs">
              {isFreeForce ? "Free-Force D3" : `Solver: ${draftManifest.canvas_defaults.solver}`}
            </Badge>
            <Badge variant="secondary" className="sidra-text-2xs capitalize">
              Explorer: {draftManifest.views_defaults.default_explorer_view} · depth={draftManifest.views_defaults.default_depth}
            </Badge>
          </div>
          <canvas
            ref={canvasRef}
            width={310}
            height={150}
            data-testid="setup-live-canvas2d"
            className="w-full h-36 rounded-lg border border-border"
          />
        </div>
      )}

      {previewSurface === "shell" && (
        <div data-testid="setup-preview-shell" className="rounded-lg border border-border bg-background/80 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => onPatchChromeDesktop({ topbar_mode: chrome.topbar_mode === "full" ? "compact" : "full" })}
              className="rounded border border-border px-2 py-1 hover:bg-muted font-medium"
            >
              TopBar: {chrome.topbar_mode}
            </button>
            <button
              type="button"
              onClick={() => onPatchChromeDesktop({ tab_style: chrome.tab_style === "stacked" ? "classic" : "stacked" })}
              className="rounded border border-border px-2 py-1 hover:bg-muted font-medium"
            >
              Tabs: {chrome.tab_style}
            </button>
          </div>
          <div className={cn("grid gap-1.5 rounded border border-border/70 p-2 bg-muted/20", chrome.ribbon_position === "right" ? "grid-cols-[1fr_28px]" : "grid-cols-[28px_1fr]")}>
            {chrome.ribbon_position !== "right" && chrome.ribbon_position !== "hidden" && (
              <div className="rounded bg-primary/15 border border-primary/30 min-h-[72px] flex items-center justify-center text-[9px] font-mono">
                Rib
              </div>
            )}
            <div className="rounded border border-border/70 bg-card/60 p-2 min-h-[72px] flex flex-col justify-between text-[10px]">
              <span className="font-medium text-foreground">Workspace ({draftPrefs.interfaceProfile})</span>
              <span className="text-muted-foreground">StatusBar: {chrome.status_bar_position}</span>
            </div>
            {chrome.ribbon_position === "right" && (
              <div className="rounded bg-primary/15 border border-primary/30 min-h-[72px] flex items-center justify-center text-[9px] font-mono">
                Rib
              </div>
            )}
          </div>
        </div>
      )}

      {previewSurface === "diff" && (
        <div data-testid="setup-preview-diff" className="space-y-2 max-h-60 overflow-y-auto pr-1">
          <p className="sidra-text-2xs font-semibold text-primary">Scope A · Personal ({personalDiffs.length} edits)</p>
          {personalDiffs.length === 0 ? (
            <p className="sidra-text-2xs text-muted-foreground">No pending Scope A preference changes.</p>
          ) : (
            personalDiffs.slice(0, 8).map((d) => (
              <div key={`a-${d.path}`} className="rounded border border-border/60 bg-background/60 px-2 py-1 font-mono text-[10px]">
                <span className="font-semibold">{d.path}</span>: <span className="text-destructive">{d.before}</span> → <span className="text-success">{d.after}</span>
              </div>
            ))
          )}
          <p className="sidra-text-2xs font-semibold text-foreground pt-1">Scope B · Vault Manifest ({vaultDiffs.length} edits)</p>
          {vaultDiffs.length === 0 ? (
            <p className="sidra-text-2xs text-muted-foreground">No pending Scope B vault changes.</p>
          ) : (
            vaultDiffs.slice(0, 8).map((d) => (
              <div key={`b-${d.path}`} className="rounded border border-border/60 bg-background/60 px-2 py-1 font-mono text-[10px]">
                <span className="font-semibold">{d.path}</span>: <span className="text-destructive">{d.before}</span> → <span className="text-success">{d.after}</span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
