import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  Compass,
  ExternalLink,
  FolderTree,
  GraduationCap,
  LayoutGrid,
  Network,
  Table2,
  Workflow,
} from "lucide-react";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import type { DeepExplorerViewKind } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { useDeepExplorerController } from "@/domains/workspace/shared/hooks/useDeepExplorerController";
import { AcademyCompetenceTreePanel } from "@/domains/workspace/components/AcademyCompetenceTreePanel";
import { DeepExplorerFilterBar } from "@/domains/workspace/components/DeepExplorerFilterBar";
import { DeepExplorerLensViews } from "@/domains/workspace/components/DeepExplorerLensViews";

const LENS_TABS: readonly {
  id: DeepExplorerViewKind;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "table", label: "Table", icon: Table2 },
  { id: "cards", label: "Cards", icon: LayoutGrid },
  { id: "tree", label: "Tree", icon: FolderTree },
  { id: "graph", label: "Canvas", icon: Network },
  { id: "diagram", label: "Solvers", icon: Workflow },
];

export interface DeepExplorerPanelProps {
  surface: "workspace_tab" | "settings_inline";
  leafId?: string;
}

/** Unified Explorer Views (`Table`, `Cards`, `Tree`) + Interactive Canvas2D delegation & Academy Tree (`ADR-0025`). */
export function DeepExplorerPanel({ surface, leafId }: DeepExplorerPanelProps) {
  const ctrl = useDeepExplorerController({ surface, leafId });

  return (
    <div
      data-testid="deep-explorer-panel"
      data-explorer-surface={surface}
      className="h-full min-h-0 flex flex-col bg-background overflow-hidden"
    >
      {/* Top View Switcher Header */}
      <div className="shrink-0 border-b border-border/70 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-muted/25">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground mr-1">
            <Compass className="h-3.5 w-3.5 text-primary" /> Explorer Views
          </span>
          {LENS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = !ctrl.showAcademyTree && ctrl.config.default_view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-explorer-lens={tab.id}
                onClick={() => ctrl.setLens(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-full sidra-text-2xs font-medium border transition-colors",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border hover:text-foreground",
                )}
              >
                <Icon className="h-3 w-3" /> {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            data-explorer-lens="academy"
            onClick={ctrl.openAcademyTree}
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-full sidra-text-2xs font-medium border transition-colors",
              ctrl.showAcademyTree
                ? "bg-info/20 text-info border-info/50"
                : "bg-card text-muted-foreground border-border hover:text-foreground",
            )}
          >
            <GraduationCap className="h-3 w-3" /> Study Tree
            {ctrl.academyEnabled && <span className="h-1.5 w-1.5 rounded-full bg-success" />}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="sidra-text-2xs font-mono">
            {ctrl.filteredItems.length}/{ctrl.allCount} node
          </Badge>
          {surface === "settings_inline" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 sidra-text-2xs gap-1"
              onClick={ctrl.openInWorkspaceTab}
            >
              <ExternalLink className="h-3 w-3" /> Buka di Tab Workspace
            </Button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="save-explorer-vault-defaults"
                onClick={ctrl.saveAsVaultDefault}
                title="Simpan tampilan & filter tab ini ke .sidra/config.json (Scope B)"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 sidra-text-2xs font-medium text-foreground hover:border-primary/50 hover:text-primary transition-colors"
              >
                <BookmarkCheck className="h-3 w-3 text-primary" />
                <span>Simpan Default Vault</span>
              </button>
              <button
                type="button"
                onClick={ctrl.openDeepExplorerSettings}
                className="inline-flex items-center gap-1 sidra-text-2xs font-semibold text-primary hover:underline"
              >
                <span>Atur Default</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {ctrl.showAcademyTree ? (
        <div className="flex-1 min-h-0 overflow-hidden">
          <AcademyCompetenceTreePanel onOpenAcademySettings={ctrl.openDeepExplorerSettings} />
        </div>
      ) : (
        <>
          <DeepExplorerFilterBar ctrl={ctrl} />

          {ctrl.pendingPhysicalSyncConfirm && (
            <div
              role="alertdialog"
              data-testid="physical-sync-confirm"
              aria-label="Konfirmasi Physical File Sync"
              className="mx-3 sm:mx-4 mt-3 rounded-xl border border-warning/50 bg-warning/10 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2 text-xs text-foreground">
                  <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Konfirmasi Structural Refactoring (Physical File Sync)
                    </p>
                    <p className="sidra-text-2xs text-muted-foreground">
                      Memindahkan {ctrl.physicalRefactorPlan.itemDiffs.length} catatan ke folder grup{" "}
                      <strong>{ctrl.config.reorganize_by}</strong> &amp; memperbarui{" "}
                      {ctrl.physicalRefactorPlan.rewrittenLinksTotal} tautan <code>[[wikilinks]]</code>.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 sidra-text-2xs"
                    onClick={ctrl.cancelPhysicalSync}
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2.5 sidra-text-2xs"
                    onClick={ctrl.confirmPhysicalSync}
                  >
                    Konfirmasi Sync Fisik
                  </Button>
                </div>
              </div>

              <pre
                data-testid="physical-sync-diff-preview"
                className="max-h-32 overflow-y-auto rounded-lg border border-border/80 bg-background/85 p-2 font-mono sidra-text-2xs text-foreground whitespace-pre-wrap"
              >
                {ctrl.physicalRefactorPlan.unifiedDiffText || "Tidak ada perubahan path folder."}
              </pre>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
            <DeepExplorerLensViews
              activeLens={ctrl.config.default_view}
              reorganizeBy={ctrl.config.reorganize_by}
              items={ctrl.filteredItems}
              groups={ctrl.groupedItems}
              diagramSolver={ctrl.diagramSolver}
              diagramLayout={ctrl.diagramLayout}
              onChangeDiagramSolver={ctrl.setDiagramSolver}
              onSelectItem={ctrl.openNodeInWorkspace}
              onCycleEpistemicStatus={ctrl.cycleItemEpistemicStatus}
              onOpenInteractiveCanvas={ctrl.openInCanvas2D}
            />
          </div>
        </>
      )}
    </div>
  );
}
