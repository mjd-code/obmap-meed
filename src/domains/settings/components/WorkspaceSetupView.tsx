import { Check, ExternalLink, RotateCcw, Sparkles, Undo2 } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import { useTranslation } from "@/global/i18n";
import { useWorkspaceSetupController } from "@/domains/settings/shared/hooks/useWorkspaceSetupController";
import { WorkspaceSetupQuickSteps } from "@/domains/settings/components/WorkspaceSetupQuickSteps";
import { WorkspaceSetupFullForm } from "@/domains/settings/components/WorkspaceSetupFullForm";
import { WorkspaceSetupLivePreview } from "@/domains/settings/components/WorkspaceSetupLivePreview";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";

export interface WorkspaceSetupViewProps {
  mode?: "settings_embedded" | "workspace_tab" | "first_vault";
  onApplied?: () => void;
  onSkip?: () => void;
}

export function WorkspaceSetupView({
  mode = "settings_embedded",
  onApplied,
  onSkip,
}: WorkspaceSetupViewProps) {
  const { t } = useTranslation();
  const ctrl = useWorkspaceSetupController();

  const handleOpenFullTab = () => {
    useWorkspaceStore.getState().openView({
      type: "workspace-setup",
      title: "Workspace Setup",
    });
  };

  const handleApply = async () => {
    const ok = await ctrl.applyAll();
    if (ok) onApplied?.();
  };

  return (
    <div id="workspace-setup" data-setup-mode={mode} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card/60 px-4 py-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Workspace Setup</h3>
            <Badge variant="outline" className="sidra-text-2xs">Opt-In · Scope A ↔ B</Badge>
          </div>
          <p className="sidra-text-2xs text-muted-foreground">
            Tailor Personal comfort (Scope A) and active Vault workflow (Scope B) with live preview before applying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 gap-0.5">
            <Button
              type="button"
              size="sm"
              data-testid="setup-depth-quick"
              variant={ctrl.setupDepth === "quick" ? "secondary" : "ghost"}
              onClick={() => ctrl.setSetupDepth("quick")}
              className="h-7 px-2.5 text-xs"
            >
              {t("settings.setup.quickMode")}
            </Button>
            <Button
              type="button"
              size="sm"
              data-testid="setup-depth-full"
              variant={ctrl.setupDepth === "full" ? "secondary" : "ghost"}
              onClick={() => ctrl.setSetupDepth("full")}
              className="h-7 px-2.5 text-xs"
            >
              {t("settings.setup.fullMode")}
            </Button>
          </div>
          {mode === "settings_embedded" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="open-workspace-setup-btn"
              onClick={handleOpenFullTab}
              className="h-7 px-2.5 text-xs gap-1"
            >
              <ExternalLink className="h-3 w-3" /> Open Setup Tab
            </Button>
          )}
        </div>
      </div>

      <div className="flex lg:hidden rounded-lg border border-border bg-muted/40 p-0.5 gap-1">
        <Button
          type="button"
          size="sm"
          data-testid="setup-mobile-pane-controls"
          variant={ctrl.mobilePane === "controls" ? "secondary" : "ghost"}
          onClick={() => ctrl.setMobilePane("controls")}
          className="flex-1 h-7 text-xs"
        >
          Configure
        </Button>
        <Button
          type="button"
          size="sm"
          data-testid="setup-mobile-pane-preview"
          variant={ctrl.mobilePane === "preview" ? "secondary" : "ghost"}
          onClick={() => ctrl.setMobilePane("preview")}
          className="flex-1 h-7 text-xs"
        >
          Live Preview
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-5 items-start">
        <div className={cn("space-y-4 min-w-0", ctrl.mobilePane === "preview" ? "hidden lg:block" : "block")}>
          {ctrl.setupDepth === "quick" ? (
            <WorkspaceSetupQuickSteps
              quickStep={ctrl.quickStep}
              draftPrefs={ctrl.draftPrefs}
              draftManifest={ctrl.draftManifest}
              personalDiffsCount={ctrl.personalDiffs.length}
              vaultDiffsCount={ctrl.vaultDiffs.length}
              onGoToStep={ctrl.goToQuickStep}
              onSelectMode={ctrl.selectWorkspaceMode}
              onPatchTheme={ctrl.patchDraftTheme}
              onSelectProfile={ctrl.selectInterfaceProfile}
              onPatchEditor={ctrl.patchDraftEditor}
              onPatchCanvasSolver={ctrl.patchDraftCanvasSolver}
              onPatchExplorerView={ctrl.patchDraftExplorerView}
            />
          ) : (
            <WorkspaceSetupFullForm
              draftPrefs={ctrl.draftPrefs}
              draftManifest={ctrl.draftManifest}
              draftRuntime={ctrl.draftRuntime}
              onSelectMode={ctrl.selectWorkspaceMode}
              onSelectProfile={ctrl.selectInterfaceProfile}
              onPatchTheme={ctrl.patchDraftTheme}
              onPatchLocale={ctrl.patchDraftLocale}
              onPatchEditor={ctrl.patchDraftEditor}
              onPatchCanvasSolver={ctrl.patchDraftCanvasSolver}
              onPatchExplorerView={ctrl.patchDraftExplorerView}
              onPatchExplorerDepth={(default_depth) => ctrl.patchDraftExplorer({ default_depth })}
              onPatchRuntime={ctrl.patchDraftRuntime}
            />
          )}
        </div>

        <div className={cn("lg:sticky lg:top-4", ctrl.mobilePane === "controls" ? "hidden lg:block" : "block")}>
          <WorkspaceSetupLivePreview
            previewSurface={ctrl.previewSurface}
            onSelectSurface={ctrl.setPreviewSurface}
            draftPrefs={ctrl.draftPrefs}
            draftManifest={ctrl.draftManifest}
            personalDiffs={ctrl.personalDiffs}
            vaultDiffs={ctrl.vaultDiffs}
            onPatchChromeDesktop={ctrl.patchDraftChromeDesktop}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          {onSkip && (
            <Button type="button" size="sm" variant="ghost" onClick={onSkip} className="h-8 text-xs">
              {t("settings.setup.skipAction")}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            data-testid="setup-discard-btn"
            disabled={!ctrl.hasUnsavedDraftChanges}
            onClick={ctrl.discardDraft}
            className="h-8 text-xs gap-1"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {t("settings.setup.discardAction")}
          </Button>
          {ctrl.canUndo && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="setup-undo-btn"
              onClick={() => void ctrl.undoLastApply()}
              className="h-8 text-xs gap-1"
            >
              <Undo2 className="h-3.5 w-3.5" /> {t("settings.setup.undoAction")}
            </Button>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          data-testid="setup-apply-btn"
          disabled={ctrl.applying}
          onClick={() => void handleApply()}
          className="h-8 text-xs gap-1.5"
        >
          <Check className="h-3.5 w-3.5" /> {t("settings.setup.applyAction")}
        </Button>
      </div>
    </div>
  );
}
